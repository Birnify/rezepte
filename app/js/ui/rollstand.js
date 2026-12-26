// Wischpositionen, die ein Neuzeichnen überstehen sollen.
const STELLEN = {
  woche: ['.woche', 'scrollLeft'],
  reihe: ['.tagreihe', 'scrollLeft'],
  bogen: ['.bogen', 'scrollTop'],
  kochblatt: ['.kochblattliste', 'scrollTop']
};
const stand = { woche: 0, reihe: 0, bogen: 0, kochblatt: 0 };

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
    if (el) el[seite] = stand[name];
  }
}

export const vergissRollstand = (...namen) => { for (const name of namen) stand[name] = 0; };
