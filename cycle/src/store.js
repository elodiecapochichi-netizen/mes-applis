import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut, browserLocalPersistence, setPersistence, connectAuthEmulator, signInWithCredential } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, setDoc, writeBatch, onSnapshot, connectFirestoreEmulator } from 'firebase/firestore';
import { firebaseConfig } from '../../src/config.js'; // même projet Firebase pour toutes les applis

export const demo = false;
let auth = null, fs = null, uid = null, unsub = [];

export function startStore(h) {
  if (!firebaseConfig) { h.onUser(null); h.onError("L'appli n'est pas encore reliée à son stockage."); return; }
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  setPersistence(auth, browserLocalPersistence).catch(() => {});
  fs = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  if (firebaseConfig.projectId.startsWith('demo-') && location.hostname === 'localhost') { // tests locaux uniquement
    connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
    connectFirestoreEmulator(fs, 'localhost', 8080);
    window.__testSignIn = (sub) => signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub, email: sub + '@test.dev', email_verified: true })));
  }
  onAuthStateChanged(auth, (u) => {
    unsub.forEach((f) => f()); unsub = [];
    uid = u ? u.uid : null;
    h.onUser(u);
    if (!u) return;
    const fail = () => h.onError('Impossible de charger tes données pour le moment.');
    unsub.push(onSnapshot(collection(fs, 'users', uid, 'cycle'), { includeMetadataChanges: true }, (snap) => {
      const days = {};
      snap.forEach((d) => { days[d.id] = d.data(); });
      h.onDays(days, !snap.metadata.fromCache);
    }, fail));
    unsub.push(onSnapshot(doc(fs, 'users', uid, 'meta', 'cycle'), { includeMetadataChanges: true }, (s) => h.onSettings(s.exists() ? s.data() : {}, !s.metadata.fromCache), fail));
  });
}

// Les écritures sont gardées sur l'appareil puis envoyées dès que le réseau revient :
// ne pas attendre ces promesses pour afficher le résultat.
export async function saveDays(map) {
  const all = Object.entries(map), jobs = [];
  for (let i = 0; i < all.length; i += 400) {
    const b = writeBatch(fs);
    for (const [k, e] of all.slice(i, i + 400)) { const r = doc(fs, 'users', uid, 'cycle', k); if (e) b.set(r, e); else b.delete(r); }
    jobs.push(b.commit());
  }
  await Promise.all(jobs);
}
export const saveSettings = (s) => setDoc(doc(fs, 'users', uid, 'meta', 'cycle'), s);
export const saveResume = (r) => setDoc(doc(fs, 'users', uid, 'resume', 'cycle'), r);

export async function signIn() {
  const p = new GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account' });
  try { await signInWithPopup(auth, p); }
  catch (e) { if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) await signInWithRedirect(auth, p); else throw e; }
}
export const signOutNow = () => signOut(auth);
