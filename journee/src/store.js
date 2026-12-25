import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut, browserLocalPersistence, setPersistence, connectAuthEmulator, signInWithCredential } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, setDoc, onSnapshot, connectFirestoreEmulator } from 'firebase/firestore';
import { firebaseConfig } from '../../src/config.js'; // une seule configuration pour toutes les applis

export const configuree = !!firebaseConfig;
let auth = null, unsub = [];

export function demarrer(h) {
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
    if (!u) { h.utilisateur(null, null); return; }
    const ref = (...p) => doc(fs, 'users', u.uid, ...p);
    h.utilisateur(u, {
      noterAlcool: (date, bu) => setDoc(ref('alcool', date), { date, drank: bu, drinks: [], ts: Date.now() }),
      garderTaches: (date, t) => setDoc(ref('journee', date), t),
      reglages: (r) => setDoc(ref('meta', 'journee'), r, { merge: true }),
      jeton: () => u.getIdToken(),
    });
    const suivre = (r, f, nom) => unsub.push(onSnapshot(r, f, () => h.erreur(nom)));
    suivre(collection(fs, 'users', u.uid, 'alcool'), (snap) => { const o = {}; snap.forEach((d) => { o[d.id] = d.data(); }); h.alcool(o); }, 'alcool');
    suivre(ref('resume', 'budget'), (d) => h.budget(d.data() || null), 'budget');
    suivre(ref('resume', 'cycle'), (d) => h.cycle(d.data() || null), 'cycle');
    suivre(ref('meta', 'journee'), (d) => h.reglages(d.data() || {}), 'réglages');
    suivre(collection(fs, 'users', u.uid, 'journee'), (snap) => { const o = {}; snap.forEach((d) => { o[d.id] = d.data(); }); h.taches(o); }, 'to-do');
  });
}
export async function connexion() {
  const p = new GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account' });
  try { await signInWithPopup(auth, p); }
  catch (e) { if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) await signInWithRedirect(auth, p); else throw e; }
}
export const deconnexion = () => signOut(auth);
