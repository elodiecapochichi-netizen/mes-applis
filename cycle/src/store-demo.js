// Remplace store.js dans l'aperçu : données d'exemple, rien n'est enregistré.
import { addDays, key } from './logic.js';

export const demo = true;
export function startStore(h) {
  const t = key(new Date()), days = {};
  const flows = [2, 3, 3, 2, 1];
  for (const [ago, n] of [[126, 5], [97, 5], [69, 4], [39, 5], [11, 5]]) {
    for (let i = 0; i < n; i++) days[addDays(t, i - ago)] = { date: addDays(t, i - ago), flow: flows[i], pain: [2, 2, 1, 0, 0][i], symptoms: i < 2 ? ['Crampes', 'Fatigue'] : [], moods: i < 2 ? ['Sensible'] : ['RAS'], note: '' };
    days[addDays(t, n - ago)] = { date: addDays(t, n - ago), flow: 0, pain: null, symptoms: [], moods: [], note: '' };
    const b = addDays(t, -ago - 2);
    days[b] = { date: b, flow: null, pain: null, symptoms: ['Ballonnements', 'Fringales'], moods: ['Irritable', 'Sensible'], note: '' };
    for (const [n, moods] of [[7, ['En forme']], [10, ['Joie', 'En forme']], [14, ['En forme', 'Calme']], [21, ['Irritable']], [23, ['Tristesse', 'Irritable']]]) {
      const k = addDays(t, n - ago);
      if (k <= t) days[k] = { date: k, flow: n === 14 && ago === 69 ? 0.5 : null, pain: null, symptoms: [], moods, libido: { 7: 1, 10: 2, 14: 3, 21: 1, 23: 0 }[n], note: '' };
    }
  }
  h.onUser({ email: '' });
  h.onSettings({ contraception: 'aucune' }, true);
  h.onDays(days, true);
}
export const saveDays = async () => {};
export const saveSettings = async () => {};
export const saveResume = async () => {};
export const signIn = async () => {};
export const signOutNow = async () => {};
