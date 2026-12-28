// Fuente de vendor/firebase-10.14.1.js: Firebase guardado DENTRO de Nova Hub (antes se bajaba de gstatic.com en cada
// apertura y, si tardaba o fallaba, la app se quedaba sin sesión). Al ser nuestro, abre también sin internet.
// Para regenerarlo, en una carpeta aparte con `npm i firebase@10.14.1 esbuild`:
//   npx esbuild firebase-bundle.mjs --bundle --minify --format=esm --target=es2020 --outfile=firebase-10.14.1.js
export { initializeApp } from 'firebase/app';
export { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
export { initializeFirestore, getFirestore, persistentLocalCache, persistentSingleTabManager, runTransaction, doc, setDoc, getDoc, getDocFromServer, deleteDoc, getDocs, collection, query, onSnapshot, arrayUnion, arrayRemove } from 'firebase/firestore';
export { getMessaging, getToken, deleteToken, isSupported as isMessagingSupported } from 'firebase/messaging';
export { GoogleAuthProvider, onAuthStateChanged, signOut } from 'firebase/auth';
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserPopupRedirectResolver, signInWithPopup } from 'firebase/auth';
import { AuthImpl, _getInstance } from '@firebase/auth/internal';

// Al abrir, Firebase solo daba por buena la sesión guardada después de consultarla con Google: con mala señal tardaba hasta
// un minuto, y cualquier falla pasajera del servidor la CERRABA. Aquí la sesión guardada vale de inmediato y se verifica
// después; solo se cierra si Google confirma que ya no es válida (cuenta deshabilitada o acceso revocado).
AuthImpl.prototype.reloadAndSetCurrentUserOrClear = async function (user) {
  await this.directlySetCurrentUser(user);
  if (user) setTimeout(() => user.reload().catch(() => {}), 1500);
};

// A propósito SIN «popupRedirectResolver»: con él (getAuth), en los celulares la sesión guardada no se restauraba hasta que
// cargaba una pieza externa de Google (apis.google.com + firebaseapp.com); si esa pieza se trababa, la app quedaba sin sesión.
export const startAuth = (app, idbOk) => initializeAuth(app, { persistence: idbOk ? [indexedDBLocalPersistence, browserLocalPersistence] : [browserLocalPersistence] });
// Esa pieza solo hace falta para ABRIR la ventana de Google: se prepara aparte, sin detener nada.
export const preparePopup = auth => _getInstance(browserPopupRedirectResolver)._initialize(auth);
export const popupSignIn = (auth, provider) => signInWithPopup(auth, provider, browserPopupRedirectResolver);
