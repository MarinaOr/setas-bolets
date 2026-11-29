/*
 * Cuentas de usuario y sincronización en la nube (Firebase Auth + Firestore).
 * Si js/firebase-config.js no tiene configuración, la app funciona en modo local.
 *
 * Estructura en Firestore (cada usuario solo puede leer/escribir lo suyo, ver firestore.rules):
 *   users/{uid}                    preferencias (idioma, tema, unidad de peso, gráficos)
 *   users/{uid}/outings/{id}       salidas
 *   users/{uid}/locations/{id}     ubicaciones
 *   users/{uid}/species/{id}       especies propias o editadas
 */
import { FIREBASE_CONFIG } from './firebase-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/11.10.0/';
const App = window.App;
const COLS = ['outings', 'locations', 'species'];

function stable(v) {
  if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
  return JSON.stringify(v === undefined ? null : v);
}

if (!FIREBASE_CONFIG || !FIREBASE_CONFIG.apiKey) {
  App.startLocal();
} else {
  start().catch(e => { console.error(e); App.fatal(String((e && e.message) || e)); });
}

async function start() {
  App.loading();
  const [{ initializeApp }, A, F] = await Promise.all([
    import(SDK + 'firebase-app.js'),
    import(SDK + 'firebase-auth.js'),
    import(SDK + 'firebase-firestore.js')
  ]);
  const app = initializeApp(FIREBASE_CONFIG);
  const auth = A.getAuth(app);
  let db;
  try {
    // Caché persistente: la app funciona sin cobertura y sincroniza al recuperarla
    db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  } catch (e) {
    db = F.getFirestore(app);
  }

  const authApi = {
    signIn: (email, pw) => A.signInWithEmailAndPassword(auth, email, pw),
    signUp: async (name, email, pw) => {
      const cred = await A.createUserWithEmailAndPassword(auth, email, pw);
      if (name) await A.updateProfile(cred.user, { displayName: name });
      return cred;
    },
    google: () => A.signInWithPopup(auth, new A.GoogleAuthProvider()),
    reset: email => { auth.languageCode = document.documentElement.lang || 'es'; return A.sendPasswordResetEmail(auth, email); },
    signOut: () => A.signOut(auth)
  };

  let unsubs = [];
  A.onAuthStateChanged(auth, u => {
    unsubs.forEach(f => f());
    unsubs = [];
    if (!u) { App.showLogin(authApi); return; }
    App.signedIn(
      { uid: u.uid, email: u.email || '', name: u.displayName || '' },
      { ...authApi, ...dataApi(u.uid) }
    );
  });

  function dataApi(uid) {
    const userRef = F.doc(db, 'users', uid);
    // "last" = lo que ya hay en la nube (o pendiente de subir), para enviar solo los cambios
    const last = { prefs: null, outings: new Map(), locations: new Map(), species: new Map() };
    const remote = { prefs: null, outings: new Map(), locations: new Map(), species: new Map() };
    const snapshot = () => ({
      prefs: remote.prefs,
      outings: [...remote.outings.values()],
      locations: [...remote.locations.values()],
      species: [...remote.species.values()]
    });

    return {
      subscribe(onData) {
        const got = new Set();
        const emit = key => { got.add(key); if (got.size === COLS.length + 1) onData(snapshot()); };
        const onErr = e => { console.error(e); App.syncError(e); };
        unsubs.push(F.onSnapshot(userRef, s => {
          remote.prefs = s.exists() ? s.data() : null;
          last.prefs = remote.prefs ? stable(remote.prefs) : null;
          emit('prefs');
        }, onErr));
        COLS.forEach(c => unsubs.push(F.onSnapshot(F.collection(userRef, c), qs => {
          qs.docChanges().forEach(ch => {
            if (ch.type === 'removed') { remote[c].delete(ch.doc.id); last[c].delete(ch.doc.id); }
            else { const d = ch.doc.data(); remote[c].set(ch.doc.id, d); last[c].set(ch.doc.id, stable(d)); }
          });
          emit(c);
        }, onErr)));
      },

      write(data) {
        const ops = [];
        const p = stable(data.prefs);
        if (p !== last.prefs) { ops.push(b => b.set(userRef, JSON.parse(p))); last.prefs = p; }
        COLS.forEach(c => {
          const seen = new Set();
          (data[c] || []).forEach(item => {
            const j = stable(item);
            seen.add(item.id);
            if (last[c].get(item.id) !== j) { ops.push(b => b.set(F.doc(userRef, c, item.id), JSON.parse(j))); last[c].set(item.id, j); }
          });
          [...last[c].keys()].forEach(id => {
            if (!seen.has(id)) { ops.push(b => b.delete(F.doc(userRef, c, id))); last[c].delete(id); }
          });
        });
        for (let i = 0; i < ops.length; i += 400) {
          const batch = F.writeBatch(db);
          ops.slice(i, i + 400).forEach(f => f(batch));
          batch.commit().catch(e => { console.error(e); App.syncError(e); });
        }
      }
    };
  }
}
