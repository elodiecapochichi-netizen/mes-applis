// Stockage de l'appli installée : Firebase, même compte et mêmes règles que l'appli alcool.
import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut, browserLocalPersistence, setPersistence, connectAuthEmulator, signInWithCredential } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, onSnapshot, writeBatch, connectFirestoreEmulator } from 'firebase/firestore';
import { firebaseConfig } from '../src/config.js';

let auth, fs, uid, stop = [];
export async function startStore(h) {
  if (!firebaseConfig) { h.onError("L'appli n'est pas encore reliée à son stockage."); return; }
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app); setPersistence(auth, browserLocalPersistence).catch(() => {});
  fs = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  if (firebaseConfig.projectId.startsWith('demo-') && location.hostname === 'localhost') { // tests locaux uniquement
    connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true }); connectFirestoreEmulator(fs, 'localhost', 8080);
    window.__testSignIn = (sub) => signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub, email: sub + '@test.dev', email_verified: true })));
  }
  onAuthStateChanged(auth, (u) => {
    stop.forEach((f) => f()); stop = []; uid = u && u.uid; h.onUser(u); if (!u) return;
    const cache = {}; // réseau absent ou très lent : après 5 s, on travaille avec la copie gardée sur l'appareil
    const t = setTimeout(() => { if (Object.values(cache).some((o) => Object.keys(o).length)) for (const c in cache) h.onData(c, { ...cache[c] }, true); }, 5000);
    stop.push(() => clearTimeout(t));
    for (const col of h.collections) stop.push(onSnapshot(collection(fs, 'users', uid, col), { includeMetadataChanges: true }, (s) => {
      const o = {}; s.forEach((d) => { o[d.id] = d.data(); }); cache[col] = { ...o }; h.onData(col, o, !s.metadata.fromCache || !s.empty || !navigator.onLine);
    }, () => h.onError('Impossible de charger tes données pour le moment.')));
  });
}
export async function ecrire(actions) { // [[collection, id, données | null]]
  for (let i = 0; i < actions.length; i += 400) {
    const b = writeBatch(fs);
    for (const [col, id, v] of actions.slice(i, i + 400)) { const d = doc(fs, 'users', uid, col, id); v ? b.set(d, v) : b.delete(d); }
    const p = b.commit(); p.catch(() => {});
    await Promise.race([p, new Promise((r) => setTimeout(r, 3000))]); // hors ligne : Firestore garde l'écriture et l'envoie au retour du réseau
  }
}
export async function telecharger(nom, data) {
  const u = URL.createObjectURL(new Blob([data])), a = document.createElement('a'); a.href = u; a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(u), 2000);
}
export const compteGoogle = true;
export async function signIn() {
  const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
  try { await signInWithPopup(auth, p); } catch (e) { if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(e?.code)) await signInWithRedirect(auth, p); else throw e; }
}
export const signOutNow = () => signOut(auth);
