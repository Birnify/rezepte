// Wischpositionen, die ein Neuzeichnen überstehen sollen.
const STELLEN = {
  kapseln: ['.chips', 'scrollLeft'],
  woche: ['.woche', 'scrollLeft'],
  reihe: ['.tagreihe', 'scrollLeft'],
  bogen: ['.bogen', 'scrollTop'],
  kochblatt: ['.kochblattliste', 'scrollTop'],
  einkaufsblatt: ['.einkaufsblatt .sicherinhalt', 'scrollTop'],
  menueblatt: ['.menueblatt .sicherinhalt', 'scrollTop']
};
/** null: noch nicht gerollt; die Reihe beginnt dann beim gewählten Eintrag. */
const stand = { kapseln: 0, woche: 0, reihe: null, bogen: 0, kochblatt: 0, einkaufsblatt: 0, menueblatt: 0 };

/** Vor dem Neuzeichnen aufrufen, solange das alte DOM noch steht. */
export function merkeRollstand() {
  for (const [name, [klasse, seite]] of Object.entries(STELLEN)) {
    const el = document.querySelector(klasse);
    if (el) stand[name] = el[seite];
  }
}

export function stelleRollstandHer() {
  for (const [name, [klasse, seite]] of Object.entries(STELLEN)) {
    const el = document.querySelector(klasse);
    if (!el) continue;
    if (stand[name] == null) el.querySelector('.gewaehlt, [aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    else el[seite] = stand[name];
  }
}

export const vergissRollstand = (...namen) => { for (const name of namen) stand[name] = name === 'reihe' ? null : 0; };
