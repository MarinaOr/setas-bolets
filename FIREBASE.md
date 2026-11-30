# Activar cuentas de usuario (Firebase) · Activar comptes d'usuari

Sin configurar Firebase la app funciona en **modo local** (datos solo en el dispositivo).
Con Firebase cada persona crea su cuenta y sus datos se guardan en la nube, sincronizados
entre el móvil y el portátil. El plan gratuito (Spark) es más que suficiente.

> **Estado:** proyecto creado — `gulets-a2aed` (Firestore en `eur3`, reglas publicadas, acceso con correo y Google,
> dominio `marinaor.github.io` autorizado). La configuración ya está en `js/firebase-config.js`.

## 1. Crear el proyecto
1. Ve a <https://console.firebase.google.com> e inicia sesión con tu cuenta de Google.
2. **Crear un proyecto** → nombre `setas-bolets` → puedes desactivar Google Analytics → **Crear**.

## 2. Registrar la app web
1. En la página del proyecto pulsa el icono **`</>` (Web)**.
2. Apodo: `setas-bolets` (no marques Firebase Hosting) → **Registrar app**.
3. Copia el objeto `firebaseConfig` que aparece (apiKey, authDomain, projectId, …).

## 3. Activar el inicio de sesión
1. Menú **Compilación → Authentication → Comenzar**.
2. Pestaña **Método de acceso**: activa **Correo electrónico/contraseña** y **Google**.
3. Pestaña **Configuración → Dominios autorizados → Añadir dominio**: `marinaor.github.io`.

## 4. Crear la base de datos
1. Menú **Compilación → Firestore Database → Crear base de datos**.
2. Ubicación: `eur3 (Europe)` o `europe-southwest1 (Madrid)` → **modo de producción**.
3. Pestaña **Reglas**: sustituye el contenido por el de [`firestore.rules`](firestore.rules) → **Publicar**.

## 5. Conectar la app
Pega la configuración en [`js/firebase-config.js`](js/firebase-config.js):

```js
export const FIREBASE_CONFIG = {
  apiKey: "…",
  authDomain: "setas-bolets.firebaseapp.com",
  projectId: "setas-bolets",
  storageBucket: "…",
  messagingSenderId: "…",
  appId: "…"
};
```

Sube el cambio a GitHub (y aumenta `CACHE` en `sw.js`). Al abrir la app aparecerá la pantalla de acceso.

> Estos valores no son secretos: identifican el proyecto. Los datos están protegidos por las reglas
> de Firestore, que solo permiten a cada usuario leer y escribir lo suyo.

## Compartir con amigos
Para compartir, cada persona necesita su cuenta con el **correo verificado** (las cuentas de Google ya lo están;
con correo y contraseña la app envía el correo de verificación al crear la cuenta).
Las reglas de [`firestore.rules`](firestore.rules) solo permiten a los amigos **leer** salidas y especies, y las
ubicaciones solo si el propietario lo ha permitido. **Cada vez que cambie `firestore.rules`, vuelve a publicarlas**
en la consola (Firestore Database → Reglas).

Si ya tenías salidas guardadas en el dispositivo, al entrar por primera vez la app te ofrecerá subirlas a tu cuenta.
