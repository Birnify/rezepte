// Nachgebauter Browserverlauf für Router und Blatt: Einträge, Zurück mit popstate, Ereignisse am Fenster.
export function baueVerlauf(start = '') {
  const horcher = {};
  const eintraege = [{ hash: start, state: null }];
  let stelle = 0;
  const melde = (art) => (horcher[art] || []).forEach((tun) => tun());

  globalThis.location = {
    get hash() { return eintraege[stelle].hash; },
    set hash(hash) { eintraege.splice(++stelle, Infinity, { hash, state: null }); },
    href: 'https://beispiel.test/rezepte/#/'
  };
  globalThis.history = {
    get state() { return eintraege[stelle].state; },
    pushState(state, _, hash) { eintraege.splice(++stelle, Infinity, { hash: hash ?? eintraege[stelle - 1].hash, state }); },
    replaceState(state, _, hash) { eintraege[stelle] = { hash: hash ?? eintraege[stelle].hash, state }; },
    back() { if (stelle > 0) { stelle--; melde('popstate'); } }
  };
  globalThis.window = {
    addEventListener(art, tun) { (horcher[art] ||= []).push(tun); },
    dispatchEvent(e) { melde(e.type); }
  };
  return { melde, anzahl: () => eintraege.length, stelle: () => stelle, hashes: () => eintraege.map((e) => e.hash) };
}
