// Übergabe an Bring über den offiziellen Import-Weg: Bring liest die statische Rezeptseite r/<id>/.
import { faktor } from '../modell/rezepte.js';

export function bringLink(r) {
  const bring = new URL('https://api.getbring.com/rest/bringrecipes/deeplink');
  bring.searchParams.set('url', new URL(`r/${r.id}/`, location.href.split('#')[0]).href);
  bring.searchParams.set('source', 'web');
  bring.searchParams.set('baseQuantity', r.portionen);
  bring.searchParams.set('requestedQuantity', r.portionen * faktor(r)); // Bring rechnet selbst; in Ansätzen stimmt nur das Vielfache
  return bring.href;
}

export const bring = {
  id: 'bring',
  name: 'Bring',
  symbol: 'bring',
  art: 'blatt', // je Gericht ein Verweis
  hinweis: 'Bring übernimmt immer das ganze Rezept, nicht deine Auswahl.',
  uebergeben: (rezepte) => rezepte.map((r) => ({ r, href: bringLink(r) }))
};
