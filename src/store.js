import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut, browserLocalPersistence, setPersistence, connectAuthEmulator, signInWithCredential } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, setDoc, onSnapshot, connectFirestoreEmulator } from 'firebase/firestore';
import { firebaseConfig } from './config.js';

let auth = null, unsub = [];
export function startStore(h) {
  if (!firebaseConfig) { h.onUser(null); h.onError("L'appli n'est pas encore reliée à son stockage."); return; }
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  setPersistence(auth, browserLocalPersistence).catch(() => {});
  const fs = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  if (firebaseConfig.projectId.startsWith('demo-') && location.hostname === 'localhost') { // tests locaux uniquement
    connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
    connectFirestoreEmulator(fs, 'localhost', 8080);
    window.__testSignIn = (sub) => signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub, email: sub + '@test.dev', email_verified: true })));
  }
  onAuthStateChanged(auth, (u) => {
    unsub.forEach((f) => f()); unsub = [];
    h.onUser(u);
    if (!u) return;
    const daysCol = collection(fs, 'users', u.uid, 'alcool');
    const setRef = doc(fs, 'users', u.uid, 'meta', 'settings');
    h.onReady({
      days: { doc: (k) => ({ set: (e) => setDoc(doc(daysCol, k), e) }) },
      settings: { set: (s) => setDoc(setRef, s) },
    });
    unsub.push(onSnapshot(daysCol, (snap) => {
      const o = {};
      snap.forEach((d) => { const v = d.data(); o[d.id] = { ...v, drinks: [...(v.drinks || [])] }; });
      h.onDays(o);
    }, () => h.onError('Impossible de charger tes données pour le moment.')));
    unsub.push(onSnapshot(setRef, (s) => h.onSettings(s.exists() ? { ...s.data() } : {}), () => {}));
  });
}
export async function signIn() {
  const p = new GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account' });
  try { await signInWithPopup(auth, p); }
  catch (e) { if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) await signInWithRedirect(auth, p); else throw e; }
}
export function signOutNow() { return signOut(auth); }
