// Stockage de la version claude.ai : base privée liée au compte Claude.
let base, dl;
const ref = (col) => base.collection(col);
export async function startStore(h) {
  const minuteur = setTimeout(() => h.onError("Tes données mettent du temps à arriver. La page continue d'essayer."), 10000);
  const c = window.claude;
  const [db, user, d] = c ? await Promise.all([c.use('db'), c.use('user'), c.use('downloads')]) : [];
  clearTimeout(minuteur);
  if (!db || !user) { h.onError('Ouvre cette page depuis claude.ai, connectée à ton compte, pour retrouver tes données.'); return; }
  dl = d; const racine = 'data/users/' + (await user.id()) + '/lists/';
  base = { collection: (x) => db.collection(racine + x) };
  h.onUser({ email: '' });
  const ecouter = (col) => {
    const t = setTimeout(() => h.onError("Tes données mettent du temps à arriver. La page continue d'essayer."), 10000);
    ref(col).onSnapshot((s) => {
      if (s.metadata.fromCache && !s.docs.length) return; // rien reçu du serveur pour l'instant
      clearTimeout(t); const o = {}; s.docs.forEach((x) => { o[x.id] = JSON.parse(JSON.stringify(x.data())); }); h.onData(col, o, !s.metadata.fromCache);
    }, () => { clearTimeout(t); h.onError('Impossible de charger tes données pour le moment. Recharge la page.'); });
  };
  h.collections.forEach(ecouter);
}
export async function ecrire(actions) { // [[collection, id, données | null]]
  const un = async ([col, id, v]) => {
    const d = ref(col).doc(id);
    for (let essai = 0; ; essai++) {
      try { await (v ? d.set(v) : d.delete()); return; } catch (e) { if (essai === 3) throw e; await new Promise((r) => setTimeout(r, 1000 * 2 ** essai)); }
    }
  };
  for (let i = 0; i < actions.length; i += 5) await Promise.all(actions.slice(i, i + 5).map(un)); // documents tous différents
}
export const telecharger = async (filename, data) => { if (!dl) throw new Error('indisponible'); await dl.save({ filename, data }); };
export const compteGoogle = false;
export const signIn = async () => {}, signOutNow = async () => {};
