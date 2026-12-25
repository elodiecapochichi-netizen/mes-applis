// Règles de calcul de l'appli budget : aucune dépendance à l'écran ni au stockage.
// Opération : {id,date,label,montant(signé),cat,cpt,src:'main'|'csv'|'reprise',brut?,dateBanque?,ts}
// Poste (charge ou revenu régulier) : {id,type,label,montant,jour,cpt,mot,averifier,pointe:{'AAAA-MM':ts},fin?:'AAAA-MM' (dernier mois),credit?,tous?:n (tous les n mois),ref?:'AAAA-MM' (un mois où elle tombe),une?:true (une seule fois, au mois ref)}

export const COMPTES = { bourso: 'BoursoBank', hello: 'Hello Bank' };
export const CATS = [
  ['courses', 'Courses'], ['restos', 'Restos et cafés'], ['loisirs', 'Loisirs et culture'],
  ['shopping', 'Vêtements et achats'], ['beaute', 'Beauté et bien-être'], ['maison', 'Maison et déco'],
  ['transport', 'Transports et voiture'], ['sante', 'Santé'], ['animaux', 'Animaux'], ['abos', 'Abonnements et téléphone'],
  ['logement', 'Logement et énergie'], ['assurances', 'Assurances'], ['credits', 'Crédits et remboursements'],
  ['impots', 'Impôts'], ['frais', 'Frais bancaires'], ['especes', "Retraits d'espèces"],
  ['proches', 'Virements à des proches'], ['divers', 'Divers'], ['aclasser', 'À classer'],
  ['revenus', 'Revenus'], ['interne', 'Entre mes comptes'],
];
export const catNom = (k) => (CATS.find((c) => c[0] === k) || ['', 'À classer'])[1];

const pad = (n) => String(n).padStart(2, '0');
export const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const parseJour = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const plusJours = (k, n) => { const d = parseJour(k); d.setDate(d.getDate() + n); return iso(d); };
export const plusMois = (m, n) => { const [y, x] = m.split('-').map(Number); return iso(new Date(y, x - 1 + n, 1)).slice(0, 7); };
export const finMois = (m) => { const [y, x] = m.split('-').map(Number); return iso(new Date(y, x, 0)); };
export const cts = (n) => Math.round(n * 100) / 100;
export const somme = (a) => cts(a.reduce((t, x) => t + x, 0));
export const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();

// « 1 000,00 », « -33,94 », « 383.6 », « 1.234,56 » → nombre, ou null
export function nombre(s) {
  let t = String(s ?? '').replace(/[\s\u00a0\u202f€]/g, '').replace('−', '-');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  return /^[+-]?\d+(\.\d+)?$/.test(t) ? cts(parseFloat(t)) : null;
}
function jourISO(s) {
  s = String(s || '').trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[0];
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/);
  return m ? (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + pad(m[2]) + '-' + pad(m[1]) : null;
}

export function lignesCSV(texte) {
  texte = texte.replace(/^\ufeff/, '');
  const tete = texte.slice(0, 2000);
  const sep = [';', '\t', ','].sort((a, b) => tete.split(b).length - tete.split(a).length)[0];
  const out = []; let l = [], c = '', q = false;
  for (let i = 0; i < texte.length; i++) {
    const x = texte[i];
    if (q) { if (x === '"') { if (texte[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; }
    else if (x === '"' && c === '') q = true;
    else if (x === sep) { l.push(c); c = ''; }
    else if (x === '\n') { l.push(c.replace(/\r$/, '')); out.push(l); l = []; c = ''; }
    else c += x;
  }
  if (c || l.length) { l.push(c); out.push(l); }
  return out.filter((r) => r.some((v) => v.trim()));
}

// Libellé lisible : « CARTE 01/02/26 FNAC.COM 4 CB*0000 » → « Fnac.com »
export function joliLibelle(brut) {
  let t = brut.replace(/^(CARTE|AVOIR|RETRAIT DAB|TDF EMIS VIA CB)\s+\d{2}\/\d{2}\/\d{2}\s*/i, '')
    .replace(/\s*CB\*\d+\s*$/i, '').replace(/^(PRLV SEPA|VIR SEPA|VIR INST|VIR|PRLV)\s+/i, '')
    .replace(/^(SUMUP|PAYPAL|MGP|MOL|HPY|KLARNA|ADEO|SC|WL|GOOGLE)\s*\*\s*/i, '').replace(/\s+\d{1,2}$/, '').trim();
  if (/^RETRAIT/i.test(brut)) t = 'Retrait ' + t;
  if (/^AVOIR/i.test(brut)) t = 'Remboursement ' + t;
  t = t.replace(/^REJET PRLV /i, 'Prélèvement rejeté : ').replace(/^COMMISSIONS FRAIS DE /i, 'Frais : ').replace(/^INTERNE LIVRET$/i, 'Virement Livret A').slice(0, 60).trim();
  t = t.replace(/\*/g, ' ');
  return t.replace(/\S+/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).replace(/^Prélèvement Rejeté/, 'Prélèvement rejeté') || brut;
}

const ENSEIGNES = [
  ['impots', /\bTAXE FONCIERE\b/],
  ['courses', /\b(CARREFOUR|INTERMARCHE|MONOPRIX|ALDI|LIDL|LECLERC|AUCHAN|FRANPRIX|PICARD|PRIMAPRIX|TGTG|NOUS ANTI|BIOCOOP|CASINO)\b/],
  ['restos', /\b(DELIVEROO|UBER ?EATS|MC ?DONALDS|CHIPOTLE|STARBUCKS|KFC|BOULANGER|BOULANGERIE|CAFE|TABAC)\b/],
  ['assurances', /\b(ASSURANCES?|ALAN|CARDIF|MAIF|MACIF|MATMUT|FLITTER)\b/],
  ['credits', /\b(ECHEANCE PRET|CACF|BANQUE ACCORD|COFIDIS|ONEY|SOFINCO|CETELEM|PAYPAL CR)\b/],
  ['impots', /\bDIRECTION GENERALE DES FINANCE/],
  ['abos', /\b(CANAL|DISNEYPLU\w*|NETFLIX|SPOTIFY|FREE MOBILE|FREE TELECOM|DEEZER|FITNESS|BASIC FIT|SOSH|ORANGE|SFR|BOUYGUES|GOOGLE ONE|GOOGLE PLA|PRIME VIDEO|OPENAI|CHATGPT)\b/],
  ['logement', /\b(EDF|ENGIE|TOTALENERGIES|TOTALE ELEC|VEOLIA|SYNDIC)\b/],
  ['transport', /\b(RATP|SNCF|NAVIGO|TOTAL|ESSOF?\d*|AUTOBACS|\w*PAYBYPHON\w*|VOIRIE|PARKING|UBER)\b/],
  ['sante', /\b(PHARMACIE|DOCTOLIB|MEDECIN|DENTISTE|LABORATOIRE)\b/],
  ['animaux', /\b(CROQUETTES|ANIMALIS|VETERINAIRE)\b/],
  ['beaute', /\b(PLANITY|SEPHORA|COIFF\w*)\b/],
  ['maison', /\b(LEROY MERLIN|IKEA|HEMA|ACTION|BETM|BM|CASTORAMA|FLEURS)\b/],
  ['loisirs', /\b(FNAC|LIVRE|LIBRAI\w*|MUSEE|CINEMA|UGC|PATHE|FDJ|FRANCAISE DES JEUX)\b/],
  ['shopping', /\b(VINTED|TEMU|TIKTOK|AMAZON|DECATHLON|LEBONCOIN|CDISCOUNT|ZARA|KIABI|SHEIN)\b/],
];
const BANQUE = {
  'Alimentation': 'courses', 'Restaurants, bars, discothèques…': 'restos', 'Pharmacie et laboratoire': 'sante',
  'Carburant': 'transport', 'Parking': 'transport', 'Transports quotidiens (métro, bus…)': 'transport', 'Entretien - Réparation': 'transport',
  'Vêtements et accessoires': 'shopping', 'Bricolage et jardinage': 'maison', 'Mobilier, électroménager, décoration…': 'maison',
  'Livres, CD/DVD, bijoux, jouets…': 'loisirs', 'Abonnements & téléphonie': 'abos', 'Crédit conso': 'credits', 'Impôts & Taxes': 'impots',
  'Retraits cash': 'especes', 'Equipements sportifs et artistiques': 'shopping', 'Virements reçus': 'revenus', 'Virements émis': 'proches',
};
// Les règles personnelles (regles : [{mot,cat}]) passent avant les enseignes connues, puis la catégorie de la banque.
export function classer(brut, montant, catBanque, regles) {
  const n = ' ' + norm(brut) + ' ';
  const r = (regles || []).filter((x) => x.mot && n.includes(' ' + x.mot + ' ')).sort((a, b) => b.mot.length - a.mot.length)[0];
  if (r) return r.cat;
  if (/^ ?RETRAIT/.test(n)) return 'especes';
  if (/^ ?VIR INTERNE/.test(n)) return 'interne';
  if (/^ ?(COMMISSIONS|INTERETS)\b/.test(n)) return 'frais';
  for (const [c, re] of ENSEIGNES) if (re.test(n)) return c;
  if (BANQUE[catBanque]) return BANQUE[catBanque];
  if (/ PAYPAL /.test(n)) return 'divers';
  if (/^ ?REJET/.test(n)) return 'aclasser';
  return montant > 0 ? 'revenus' : /^ ?VIR /.test(n) ? 'proches' : 'aclasser';
}
// Mot-clé d'un commerçant, pour créer une règle
export const motCle = (op) => norm(op.src === 'csv' ? op.brut.replace(/^(CARTE|AVOIR|RETRAIT DAB|TDF EMIS VIA CB)\s+\d{2}\/\d{2}\/\d{2}\s*/i, '').replace(/\s*CB\*\d+\s*$/i, '').replace(/^(PRLV SEPA|VIR SEPA|VIR INST|VIR|PRLV)\s+/i, '').replace(/\s+\d{1,2}$/, '') : op.label);

function empreinte(s) { // identifiant stable d'une ligne de relevé
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (b >>> 0).toString(36) + (a >>> 0).toString(36);
}

// Hello Bank : première ligne « type de compte;…;****1234;date;;solde », puis date;type;type court;libellé;montant.
// Ramène ses libellés à rallonge à la forme courte de BoursoBank, sans numéro de compte ni référence.
function courtHello(lib) {
  const u = (t) => t.replace(/\s+/g, ' ').trim(); let m;
  if ((m = lib.match(/^FACTURE CARTE DU (\d\d)(\d\d)(\d\d) (.*?)\s*CARTE\s+\d{4}X/))) return u(`CARTE ${m[1]}/${m[2]}/${m[3]} ${m[4].slice(0, 16)}`); // commerçant sur 16 caractères, puis la ville
  if ((m = lib.match(/^RETRAIT DAB (\d\d\/\d\d\/\d\d)/))) return m[0] + ' DISTRIBUTEUR';
  if ((m = lib.match(/^PRLV SEPA (RETOURNE )?(.*?)\s*(ECH\/|MDT\/|$)/))) return (m[1] ? 'REJET PRLV ' : 'PRLV SEPA ') + u(m[2].replace(/^PAYPAL.*/, 'PAYPAL'));
  if (/^VIRT? CPTE A CPTE/.test(lib)) return 'VIR INTERNE LIVRET';
  if ((m = lib.match(/^VIR SEPA (?:INST )?RECU \/DE (.*?)\s*(\/|$)/))) return 'VIR ' + u(m[1]);
  if ((m = lib.match(/^VIR SEPA (?:INST )?EMIS \/MOTIF (.*?)\s*\/BEN (.*?)\s*(\/REF|$)/))) { const x = u(m[1].replace(/^WERO \w+/, '').replace(/^(VIREMENT DE .*|AUTRE)$/, '')); return 'VIR ' + u(m[2]) + (x ? ' - ' + x : ''); }
  if ((m = lib.match(/^VIREMENT FAVEUR TIERS (?:VR\.PERMANENT )?(.*)/))) return 'VIR ' + u(m[1]);
  return /^ECHEANCE PRET/.test(lib) ? 'ECHEANCE PRET' : u(lib);
}
function lireHello(L, regles) {
  const type = L[0][0].replace(/&amp;/g, '&').replace(/&egrave;/g, 'è').replace(/&eacute;/g, 'é');
  if (!/ch[eè]que/i.test(type)) return { cpt: null, ops: [], solde: null, autre: type };
  const vus = {}, ops = [];
  for (const r of L.slice(1)) {
    const d = jourISO(r[0]), m = nombre(r[r.length - 1]), lib = (r[3] || r[1] || '').trim(); if (!d || m == null || !lib) continue;
    const base = d + '|' + norm(lib) + '|' + m.toFixed(2), brut = courtHello(lib), a = brut.match(/^(?:CARTE|RETRAIT DAB) (\d\d\/\d\d\/\d\d)/); vus[base] = (vus[base] || 0) + 1;
    ops.push({ cle: base + '|' + vus[base], date: (a && jourISO(a[1])) || d, dateBanque: d, label: joliLibelle(brut), brut, montant: m, cat: classer(brut, m, '', regles), src: 'csv' });
  }
  const s = nombre(L[0][L[0].length - 1]), j = jourISO(L[0][3]);
  return { cpt: 'hello', ops, solde: s != null && j ? { montant: s, date: j } : null };
}

// Lit un relevé. Renvoie {cpt|null, ops, solde:{montant,date}|null}
export function lireReleve(texte, regles) {
  const L = lignesCSV(texte); if (!L.length) return { cpt: null, ops: [], solde: null };
  if (/^\*{2,}\d{4}$/.test((L[0][2] || '').trim())) return lireHello(L, regles);
  const cles = L[0].map((h) => norm(h)); const idx = (f) => cles.findIndex(f);
  let iD = idx((h) => /^DATE/.test(h)), iL = idx((h) => /^(LIBELLE|LABEL)$/.test(h)), corps = L.slice(1), iM = -1, iS = -1, iC = -1, iN = -1;
  if (iL < 0) iL = idx((h) => /LIBELLE|LABEL/.test(h));
  if (iD >= 0 && iL >= 0) {
    const soldes = cles.map((h, i) => (/^SOLDE$|^ACCOUNTBALANCE$/.test(h) ? i : -1)).filter((i) => i >= 0);
    iM = idx((h) => /^(MONTANT|AMOUNT)/.test(h));
    if (iM < 0) iM = soldes.shift() ?? -1; // BoursoBank nomme « Solde » le montant ET le solde
    iS = soldes.length ? soldes[soldes.length - 1] : -1;
    iC = idx((h) => /^(CATEGORIE|CATEGORY)$/.test(h)); iN = idx((h) => /^(LIBELLE COMPTE|ACCOUNTLABEL)$/.test(h));
  } else corps = L; // sans en-tête reconnu : on devine colonne par colonne
  const vus = {}, ops = []; let cpt = null, solde = null;
  for (const r of corps) {
    let d, lib, m;
    if (iM >= 0) { d = jourISO(r[iD]); lib = r[iL]; m = nombre(r[iM]); }
    else {
      d = r.map(jourISO).find(Boolean);
      m = [...r].reverse().filter((v) => /[.,]\d{1,2}\s*€?\s*$/.test(v) && !jourISO(v)).map(nombre).find((v) => v != null);
      lib = r.filter((v) => /[A-Za-z]{2}/.test(v)).sort((a, b) => b.length - a.length)[0];
    }
    if (!d || m == null || !lib) continue;
    lib = lib.replace(/\s+/g, ' ').trim();
    if (iN >= 0 && /bourso/i.test(r[iN])) cpt = 'bourso';
    const s = iS >= 0 ? nombre(r[iS]) : null;
    if (s != null && (!solde || d > solde.date)) solde = { montant: s, date: d };
    const base = d + '|' + norm(lib) + '|' + m.toFixed(2); vus[base] = (vus[base] || 0) + 1;
    const achat = lib.match(/^(?:CARTE|AVOIR|RETRAIT DAB|TDF EMIS VIA CB)\s+(\d{2}\/\d{2}\/\d{2})/i);
    ops.push({ cle: base + '|' + vus[base], date: (achat && jourISO(achat[1])) || d, dateBanque: d, label: joliLibelle(lib), brut: lib, montant: m,
      cat: classer(lib, m, iC >= 0 ? r[iC] : '', regles), src: 'csv' });
  }
  return { cpt, ops, solde };
}

// Compare un relevé aux opérations connues : nouvelles, déjà là, et saisies à la main retrouvées
export function comparer(ops, cpt, connues) {
  const nouvelles = [], rapprochees = []; let deja = 0;
  const libres = Object.values(connues).filter((o) => o.src !== 'csv' && o.cpt === cpt);
  for (const { cle, ...o } of [...ops].reverse()) {
    const id = 'c' + empreinte(cpt + '|' + cle);
    if (connues[id]) { deja++; continue; }
    const op = { ...o, id, cpt };
    // Une reprise d'une ancienne appli n'a que son mois de sûr, et son montant est parfois arrondi
    const proches = libres.filter((m) => (m.src === 'reprise' ? m.date.slice(0, 7) === o.date.slice(0, 7) && m.montant * o.montant > 0 && Math.abs(m.montant - o.montant) <= 1
      : m.montant === o.montant && m.date >= plusJours(o.date, -4) && m.date <= plusJours(o.dateBanque, 1)))
      .sort((a, b) => Math.abs(a.montant - o.montant) - Math.abs(b.montant - o.montant) || Math.abs(parseJour(a.date) - parseJour(o.date)) - Math.abs(parseJour(b.date) - parseJour(o.date)));
    if (proches[0]) {
      const m = proches[0]; libres.splice(libres.indexOf(m), 1);
      op.cat = m.cat; if (m.label) op.label = m.label; rapprochees.push(m.id);
    }
    nouvelles.push(op);
  }
  return { nouvelles, deja, rapprochees };
}

// Une saisie faite à la main n'est pas encore dans le solde connu de la banque
function pasEncoreAuSolde(op, s) {
  if (op.src !== 'main') return false;
  return s.origine === 'csv' ? op.date >= plusJours(s.date, -7) : op.ts > s.ts;
}
const rangMois = (m) => { const [y, x] = m.split('-').map(Number); return y * 12 + x - 1; };
// Mensualités encore à payer, celle du mois comprise tant qu'elle n'est pas passée ; null sans date de fin
export const restantes = (p, mois, vu) => (p.fin && !p.une ? Math.max(0, rangMois(p.fin) - rangMois(mois) + (vu ? 0 : 1)) : null);
export const moisDeFin = (n, mois, vu) => { const r = rangMois(mois) + n - (vu ? 0 : 1); return `${Math.floor(r / 12)}-${String(r % 12 + 1).padStart(2, '0')}`; };
// Jour de prélèvement : celui indiqué, sinon celui du dernier passage repéré dans un relevé
// Une ligne qui revient tous les n mois tombe-t-elle ce mois-ci ? Et sinon, quand ?
export const tombe = (p, mois) => p.une ? p.ref === mois : !(p.tous > 1 && p.ref) || (rangMois(mois) - rangMois(p.ref)) % p.tous === 0;
export const prochain = (p, mois) => { if (p.une) return p.ref; while (!tombe(p, mois)) mois = plusMois(mois, 1); return mois; };
const jourVu = (p, ops) => { const d = ops.filter((x) => x.src === 'csv' && correspond(p, x)).map((x) => x.date).sort().pop(); return d ? +d.slice(8) : null; };
const correspond = (p, x) => !!p.mot && (Math.sign(x.montant) === (p.type === 'revenu' ? 1 : -1) || (p.type === 'charge' && /^REJET/.test(x.brut || ''))) && (' ' + norm((x.brut || '') + ' ' + x.label) + ' ').includes(' ' + p.mot + ' ');
export function etatPoste(p, mois, ops) {
  if (p.pointe && p.pointe[mois]) return { vu: true, ts: p.pointe[mois], main: true };
  if (p.mot) {
    const o = ops.filter((x) => x.date.slice(0, 7) === mois && correspond(p, x));
    const net = somme(o.map((x) => x.montant)) * (p.type === 'revenu' ? 1 : -1); // un prélèvement rejeté reste à payer
    if (net > 0) return { vu: true, montant: net };
  }
  return { vu: false };
}
export function bilan({ ops, postes, soldes, enveloppes, jour, regles = [] }) {
  const mois = jour.slice(0, 7), fin = finMois(mois), O = Object.values(ops);
  const comptes = {}, manquants = [];
  for (const c in COMPTES) {
    const s = soldes[c];
    if (!s) { manquants.push(c); continue; }
    comptes[c] = cts(s.montant + somme(O.filter((o) => o.cpt === c && pasEncoreAuSolde(o, s)).map((o) => o.montant)));
  }
  const attendus = [], charges = [];
  for (const p of Object.values(postes)) {
    if (p.averifier || (p.fin && p.fin < mois) || !tombe(p, mois)) continue;
    const e = etatPoste(p, mois, O), l = { ...p, ...e, montant: p.montant, reel: e.montant, jour: p.jour || jourVu(p, O), reste: restantes(p, mois, e.vu) };
    l.compte = !manquants.includes(p.cpt);
    (p.type === 'revenu' ? attendus : charges).push(l);
    // coché après le dernier solde connu : l'argent a bougé, le solde pas encore
    if (e.main && soldes[p.cpt] && e.ts > soldes[p.cpt].ts) comptes[p.cpt] = cts(comptes[p.cpt] + (p.type === 'revenu' ? 1 : -1) * p.montant);
  }
  const tri = (a, b) => (a.jour || 32) - (b.jour || 32); attendus.sort(tri); charges.sort(tri);
  const total = somme(Object.values(comptes));
  // Charges du mois dernier tombées après le dernier solde connu : sans relevé plus récent, elles restent à déduire
  const avant = plusMois(mois, -1), retard = Object.values(postes).filter((p) => p.type === 'charge' && !p.averifier && !(p.fin && p.fin < avant) && tombe(p, avant) && soldes[p.cpt]
    && (p.jour || jourVu(p, O)) && soldes[p.cpt].date < `${avant}-${String(Math.min(p.jour || jourVu(p, O), +finMois(avant).slice(8))).padStart(2, '0')}` && ((e) => !e.vu || (e.main && e.ts > soldes[p.cpt].ts))(etatPoste(p, avant, O)));
  const aPayer = somme([...charges.filter((l) => !l.vu && l.compte), ...retard].map((l) => l.montant));
  const aRecevoir = somme(attendus.filter((l) => !l.vu && l.compte).map((l) => l.montant));
  // Part des enveloppes pas encore dépensée : réservée, sans recompter une charge à venir de la même catégorie
  const env = etatEnveloppes(enveloppes, O, mois), prevus = charges.filter((l) => !l.vu && l.compte);
  const reserve = somme(env.map((e) => Math.max(0, e.reste - somme(prevus.filter((l) => e.cats.includes(classer(l.mot || l.label, -1, '', regles))).map((l) => l.montant)))));
  const avantEnv = cts(total + aRecevoir - aPayer), reste = cts(avantEnv - reserve);
  // Compte qui passerait sous zéro d'ici la fin du mois, prélèvement après prélèvement
  const manque = {};
  for (const c in comptes) {
    let s = comptes[c] - somme(retard.filter((p) => p.cpt === c).map((p) => p.montant)), bas = Math.min(0, s);
    for (const l of [...attendus, ...charges].filter((x) => !x.vu && x.cpt === c).sort(tri)) { s += l.type === 'revenu' ? l.montant : -l.montant; bas = Math.min(bas, s); }
    if (bas < 0 && comptes[c] >= 0) manque[c] = cts(-bas);
  }
  const jours = Math.round((parseJour(fin) - parseJour(jour)) / 864e5) + 1;
  return { mois, fin, jours, comptes, manquants, total, aPayer, aRecevoir, retard, reserve, avantEnv, reste, manque, parJour: reste > 0 ? Math.floor(reste / jours * 100) / 100 : 0,
    charges, attendus, enveloppes: env, mois_: resumeMois(O, mois) };
}
export const etatEnveloppes = (env, O, mois) => (env || []).map((e) => {
  const depense = Math.max(0, -somme(O.filter((o) => o.date.slice(0, 7) === mois && e.cats.includes(o.cat)).map((o) => o.montant)));
  return { ...e, depense: cts(depense), reste: cts(e.budget - depense) };
});
// Actualisation France Travail : à faire à partir du 28, au plus tard le 15 du mois suivant. Renvoie le mois à déclarer, ou null.
export function actualisation(attendus, jour, faites = {}) {
  const l = attendus.find((x) => / FRANCE TRAVAIL /.test(` ${x.mot} `)), j = +jour.slice(8), mois = jour.slice(0, 7); if (!l) return null;
  const m = j >= 28 ? mois : j <= 15 && !l.vu ? plusMois(mois, -1) : null;
  return m && !faites[m] ? m : null;
}
// Les virements entre ses propres comptes ne sont ni des revenus ni des dépenses
export function resumeMois(O, mois) {
  const l = O.filter((o) => o.date.slice(0, 7) === mois && o.cat !== 'interne'), par = {};
  for (const o of l) if (o.cat !== 'revenus') par[o.cat] = cts((par[o.cat] || 0) - o.montant);
  return { entrees: somme(l.filter((o) => o.cat === 'revenus').map((o) => o.montant)), sorties: somme(Object.values(par)),
    parCat: Object.entries(par).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]) };
}
