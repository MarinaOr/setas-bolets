/*
 * Cuentas de usuario y sincronización en la nube (Firebase Auth + Firestore).
 * Si js/firebase-config.js no tiene configuración, la app funciona en modo local.
 *
 * Estructura en Firestore (cada usuario solo puede leer/escribir lo suyo, ver firestore.rules):
 *   users/{uid}                    preferencias (idioma, tema, unidad de peso, gráficos, temporadas…)
 *   users/{uid}/outings/{id}       salidas
 *   users/{uid}/locations/{id}     ubicaciones
 *   users/{uid}/species/{id}       especies propias o editadas
 *   users/{uid}/recipes/{id}       recetas propias
 *
 * Garantías para no perder datos:
 *   - Caché persistente de Firestore: los cambios hechos sin conexión se guardan en el
 *     dispositivo y se suben solos al recuperar la conexión (también tras cerrar la app).
 *   - Si una escritura falla, se deshace el registro de "ya enviado" para que se vuelva a
 *     enviar, y la app guarda una copia local de los cambios hasta que se confirmen.
 *   - El estado (guardado / pendiente / error) se comunica a la app con App.syncStatus().
 */
import { FIREBASE_CONFIG } from './firebase-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/11.10.0/';
const App = window.App;
const COLS = ['outings', 'locations', 'species', 'recipes'];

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
      // verificar el correo es necesario para que los amigos puedan compartir con esta cuenta
      auth.languageCode = document.documentElement.lang || 'es';
      A.sendEmailVerification(cred.user).catch(e => console.warn(e));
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
      { ...authApi, ...dataApi(u.uid), ...shareApi(u) }
    );
  });

  /*
   * Compartir con amigos (solo lectura):
   *   shares/{yo}                 { ownerName, ownerEmail, viewers: [uid], locViewers: [uid] }
   *   users/{yo}/private/shares   { people: { uid: { name, email } } }   (solo lo veo yo)
   *   emails/{correo}             { uid, name }   directorio de correos verificados
   */
  function shareApi(u) {
    const me = u.uid;
    const shareRef = F.doc(db, 'shares', me);
    const infoRef = F.doc(db, 'users', me, 'private', 'shares');
    const emailId = e => String(e || '').trim().toLowerCase();
    async function registerEmail() {
      if (!u.email || !u.emailVerified) return;
      try { await F.setDoc(F.doc(db, 'emails', emailId(u.email)), { uid: me, name: u.displayName || '' }); }
      catch (e) { console.warn(e); }
    }
    registerEmail();

    return {
      emailVerified: () => !!u.emailVerified,
      sendVerification: () => { auth.languageCode = document.documentElement.lang || 'es'; return A.sendEmailVerification(u); },
      async refreshVerification() {
        await u.reload();
        await u.getIdToken(true);   // el token debe incluir email_verified para las reglas
        if (u.emailVerified) await registerEmail();
        return !!u.emailVerified;
      },

      watchShares(onMine, onWithMe) {
        let mine = { viewers: [], locViewers: [] };
        let info = {};
        const emitMine = () => onMine((mine.viewers || []).map(id => ({
          uid: id, name: (info[id] || {}).name || '', email: (info[id] || {}).email || '',
          locations: (mine.locViewers || []).includes(id)
        })));
        unsubs.push(F.onSnapshot(shareRef, s => { mine = s.exists() ? s.data() : { viewers: [], locViewers: [] }; emitMine(); }, e => console.warn(e)));
        unsubs.push(F.onSnapshot(infoRef, s => { info = s.exists() ? (s.data().people || {}) : {}; emitMine(); }, e => console.warn(e)));
        unsubs.push(F.onSnapshot(F.query(F.collection(db, 'shares'), F.where('viewers', 'array-contains', me)), qs => {
          onWithMe(qs.docs.map(d => {
            const x = d.data();
            return { uid: d.id, name: x.ownerName || '', email: x.ownerEmail || '', locations: (x.locViewers || []).includes(me) };
          }));
        }, e => console.warn(e)));
      },

      async addViewer(email) {
        const id = emailId(email);
        if (!id || id === emailId(u.email)) throw { code: 'share/self' };
        const found = await F.getDoc(F.doc(db, 'emails', id));
        if (!found.exists()) throw { code: 'share/not-found' };
        const fid = found.data().uid;
        if (fid === me) throw { code: 'share/self' };
        // per defecte l'amic veu el tauler, les sortides i també les ubicacions (es pot treure)
        const cur = await F.getDoc(shareRef);
        if (!cur.exists()) {
          await F.setDoc(shareRef, { ownerName: u.displayName || '', ownerEmail: u.email || '', viewers: [fid], locViewers: [fid] });
        } else {
          await F.updateDoc(shareRef, { ownerName: u.displayName || '', ownerEmail: u.email || '', viewers: F.arrayUnion(fid), locViewers: F.arrayUnion(fid) });
        }
        await F.setDoc(infoRef, { people: { [fid]: { name: found.data().name || '', email: id } } }, { merge: true });
        return { uid: fid, name: found.data().name || id };
      },
      async removeViewer(fid) {
        await F.updateDoc(shareRef, { viewers: F.arrayRemove(fid), locViewers: F.arrayRemove(fid) });
        await F.setDoc(infoRef, { people: { [fid]: F.deleteField() } }, { merge: true });
      },
      setLocationAccess(fid, on) {
        return F.updateDoc(shareRef, { locViewers: on ? F.arrayUnion(fid) : F.arrayRemove(fid) });
      },
      async readFriend(fid, withLocations) {
        const col = c => F.getDocs(F.collection(db, 'users', fid, c)).then(qs => qs.docs.map(d => d.data()));
        const [outings, species, locations] = await Promise.all([
          col('outings'), col('species'), withLocations ? col('locations') : Promise.resolve([])
        ]);
        return { outings, species, locations };
      },

      /*
       * Enviar una ubicació o una recepta a un amic: queda a users/{amic}/inbox/{id}
       * fins que l'accepta (se'n fa una còpia) o la descarta. Les regles només ho permeten
       * si som amics: ell és a la meva llista o jo a la seva.
       */
      sendToFriend(fid, item) {
        const id = 'i-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
        return F.setDoc(F.doc(db, 'users', fid, 'inbox', id), JSON.parse(JSON.stringify({
          id, type: item.type, data: item.data,
          fromUid: me, fromName: u.displayName || '', fromEmail: u.email || '', createdAt: Date.now()
        })));
      },
      watchInbox(onItems) {
        unsubs.push(F.onSnapshot(F.collection(db, 'users', me, 'inbox'), qs => {
          onItems(qs.docs.map(d => d.data()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
        }, e => console.warn(e)));
      },
      deleteInboxItem(id) { return F.deleteDoc(F.doc(db, 'users', me, 'inbox', id)); }
    };
  }

  function dataApi(uid) {
    const userRef = F.doc(db, 'users', uid);
    // "last" = lo que ya hay en la nube o está pendiente de subir; se envían solo las diferencias
    const last = { prefs: null, outings: new Map(), locations: new Map(), species: new Map(), recipes: new Map() };
    const remote = { prefs: null, outings: new Map(), locations: new Map(), species: new Map(), recipes: new Map() };
    const pendingFlags = {};   // por colección: ¿hay escrituras locales aún no confirmadas por el servidor?
    let inFlight = 0;          // lotes enviados en esta sesión pendientes de confirmación
    let failed = false;        // el último intento falló

    const isPending = () => inFlight > 0 || Object.values(pendingFlags).some(Boolean);
    const report = () => App.syncStatus(failed ? 'error' : isPending() ? 'pending' : 'synced');

    const snapshot = () => ({
      prefs: remote.prefs,
      outings: [...remote.outings.values()],
      locations: [...remote.locations.values()],
      species: [...remote.species.values()],
      recipes: [...remote.recipes.values()]
    });

    return {
      hasPending: () => isPending() || failed,

      subscribe(onData) {
        const got = new Set();
        const emit = key => { got.add(key); if (got.size === COLS.length + 1) onData(snapshot()); };
        const onErr = e => { console.error(e); failed = true; report(); App.syncError(e); };
        const opts = { includeMetadataChanges: true };
        unsubs.push(F.onSnapshot(userRef, opts, s => {
          pendingFlags.prefs = s.metadata.hasPendingWrites;
          remote.prefs = s.exists() ? s.data() : null;
          last.prefs = remote.prefs ? stable(remote.prefs) : null;
          report();
          emit('prefs');
        }, onErr));
        COLS.forEach(c => unsubs.push(F.onSnapshot(F.collection(userRef, c), opts, qs => {
          pendingFlags[c] = qs.metadata.hasPendingWrites;
          qs.docChanges().forEach(ch => {
            if (ch.type === 'removed') { remote[c].delete(ch.doc.id); last[c].delete(ch.doc.id); }
            else { const d = ch.doc.data(); remote[c].set(ch.doc.id, d); last[c].set(ch.doc.id, stable(d)); }
          });
          report();
          emit(c);
        }, onErr)));
      },

      write(data) {
        const ops = [];       // { apply(batch), undo() }
        const p = stable(data.prefs);
        if (p !== last.prefs) {
          const prev = last.prefs;
          ops.push({ apply: b => b.set(userRef, JSON.parse(p)), undo: () => { last.prefs = prev; } });
          last.prefs = p;
        }
        COLS.forEach(c => {
          const seen = new Set();
          (data[c] || []).forEach(item => {
            const j = stable(item);
            seen.add(item.id);
            const prev = last[c].get(item.id);
            if (prev !== j) {
              ops.push({
                apply: b => b.set(F.doc(userRef, c, item.id), JSON.parse(j)),
                undo: () => { if (prev === undefined) last[c].delete(item.id); else last[c].set(item.id, prev); }
              });
              last[c].set(item.id, j);
            }
          });
          [...last[c].keys()].forEach(id => {
            if (seen.has(id)) return;
            const prev = last[c].get(id);
            ops.push({ apply: b => b.delete(F.doc(userRef, c, id)), undo: () => { last[c].set(id, prev); } });
            last[c].delete(id);
          });
        });
        for (let i = 0; i < ops.length; i += 400) {
          const chunk = ops.slice(i, i + 400);
          const batch = F.writeBatch(db);
          chunk.forEach(o => o.apply(batch));
          inFlight++;
          report();
          // Sin conexión, la promesa queda pendiente hasta que el servidor confirma (el cambio ya está
          // guardado en la caché persistente del dispositivo y se subirá solo).
          batch.commit().then(() => {
            inFlight--;
            failed = false;
            report();
            App.syncOk();
          }).catch(e => {
            console.error(e);
            inFlight--;
            chunk.forEach(o => o.undo());   // se volverá a enviar en el próximo intento
            failed = true;
            report();
            App.syncError(e);
          });
        }
        if (!ops.length) report();
      }
    };
  }
}
