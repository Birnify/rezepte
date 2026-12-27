// Gerade so viel Seite, wie Bühne, Meldung und untere Zeile unter Node brauchen.
export class Teil {
  constructor() { Object.assign(this, { dataset: {}, classList: { toggle() {}, add() {}, remove() {} }, horcher: {}, kinder: [], hidden: false, textContent: '', offsetHeight: 64 }); this.style = { setProperty() {} }; }
  addEventListener(art, tun) { this.horcher[art] = tun; }
  append(...neue) { for (const k of neue) { this.kinder.push(k); k.parentNode = this; } }
  replaceChildren(...neue) { this.kinder.forEach((k) => { k.parentNode = null; }); this.kinder = []; this.append(...neue); }
  setAttribute(name, wert) { this[name] = wert; }
  contains() { return false; }
  focus() {}
  querySelector() { return null; }
  querySelectorAll() { return []; }
}

/** Der Aktionsknopf der gezeigten Meldung (Text, Knopf, ×), sonst undefined. */
export const meldungsKnopf = (platz) => platz.kinder[0]?.kinder.find((k) => k.className === 'meldungsknopf');
export const meldungsText = (platz) => platz.kinder[0]?.kinder[0].textContent;
