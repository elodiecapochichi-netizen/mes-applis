export const MESSAGES = {
  non_autorise: 'La passerelle Notion n’a pas reconnu ton compte Google.',
  cle_notion_refusee: 'La clé Notion a expiré ou a été supprimée : il faut en créer une nouvelle.',
  reglage_manquant: 'Il manque un réglage dans la passerelle Notion.',
};
export const adresseValide = (u) => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u);

export async function appeler(url, corps) {
  let r;
  // text/plain : évite la requête préalable que Google Apps Script ne sait pas traiter
  try { r = await (await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(corps) })).json(); }
  catch (e) { throw new Error(navigator.onLine ? 'Notion ne répond pas pour le moment.' : 'Tu es hors ligne : voici la dernière liste reçue.'); }
  if (!r.ok) throw new Error(MESSAGES[r.erreur] || 'Notion ne répond pas pour le moment.');
  return r;
}
