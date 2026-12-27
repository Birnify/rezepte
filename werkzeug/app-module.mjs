// Die App hat keine package.json; ohne den Hinweis hielte Node ihre ES-Module für CommonJS. Danach lassen sie sich laden.
import { register } from 'node:module';

register(`data:text/javascript,${encodeURIComponent(`export function load(url, kontext, weiter) {
  return weiter(url, url.includes('/app/js/') ? { ...kontext, format: 'module' } : kontext);
}`)}`);
