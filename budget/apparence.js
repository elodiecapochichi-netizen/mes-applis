// Une couleur et une icône par catégorie. Vert, rouge et ambre restent réservés à : argent reçu, dépassement, à compléter.
const A = {
  courses: ['#c56a12', 'M4 5h2l2 10h9l2-7H7M9 19h.01M16 19h.01'], restos: ['#b8336f', 'M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 21V3c-3 2-4 5-4 9h4'],
  loisirs: ['#7446c0', 'M4 8h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM14 8v10'], shopping: ['#a33fae', 'M5 8h14l1 13H4zM9 8V6a3 3 0 0 1 6 0v2'],
  beaute: ['#cc5486', 'M12 21c-5-3-8-6-8-10 4 0 7 2 8 5 1-3 4-5 8-5 0 4-3 7-8 10zM12 14c-2-3-2-7 0-10 2 3 2 7 0 10'], maison: ['#86632f', 'M4 11l8-7 8 7v9H4zM10 20v-6h4v6'],
  transport: ['#2068bd', 'M5 16V9l2-4h10l2 4v7zM5 11h14M8 16v3M16 16v3M8 13.500h.01M16 13.500h.01'], sante: ['#0c807e', 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z'],
  animaux: ['#8a6d14', 'M12 12c-3 0-5 3-5 5s2 3 5 2c3 1 5 0 5-2s-2-5-5-5M6 10h.01M10 6h.01M14 6h.01M18 10h.01'], abos: ['#4455b8', 'M4 5h16v11H4zM9 20h6M10 8l5 2.500-5 2.500z'],
  logement: ['#50666f', 'M13 3L5 14h6l-1 7 8-11h-6z'], assurances: ['#2f7488', 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z'], credits: ['#84402f', 'M3 6h18v12H3zM3 10h18M7 15h4'],
  impots: ['#50547a', 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6'], frais: ['#6c6c6c', 'M4 10l8-6 8 6M6 10v8M12 10v8M18 10v8M4 21h16'], especes: ['#5d7a2c', 'M3 7h18v10H3zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5'],
  proches: ['#95496c', 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3 20c0-4 2-6 5-6s5 2 5 6M16 11a3 3 0 1 0-1-5.800M16 14c3 0 5 2 5 6'], divers: ['#64757c', 'M6 12h.01M12 12h.01M18 12h.01'],
  aclasser: ['#a87400', 'M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 18h.01'], revenus: ['#157354', 'M12 4v14M6 12l6 6 6-6'], interne: ['#6f868d', 'M4 9h15l-4-4M20 15H5l4 4'],
};
export const couleur = (c) => (A[c] || A.divers)[0];
export const icone = (c) => `<span class="ic" style="background:${couleur(c)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${(A[c] || A.divers)[1]}"/></svg></span>`;
