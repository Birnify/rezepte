// Dieselbe App noch einmal laden, wie in einem zweiten Fenster: eigene Module, gemeinsamer Browserspeicher.
import { register } from 'node:module';

register(`data:text/javascript,${encodeURIComponent(`export async function resolve(name, kontext, weiter) {
  const ziel = await weiter(name, kontext);
  const fenster = new URL(kontext.parentURL || 'file:///').searchParams.get('fenster');
  return fenster && ziel.url.includes('/app/js/') && !ziel.url.includes('?') ? { ...ziel, url: ziel.url + '?fenster=' + fenster } : ziel;
}`)}`);

/** Module eines Fensters laden: `await fenster('b', 'modell/plan.js')`. */
export const fenster = (name, pfad) => import(`../js/${pfad}?fenster=${name}`);
