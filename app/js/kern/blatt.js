// Das eine Blatt, das von unten über einer Ansicht liegen kann. Was darin steht, bestimmt die Ansicht.
let offen = null;

export const offenesBlatt = () => offen;
export const oeffneBlatt = (blatt) => { offen = blatt; };
export const schliesseBlatt = () => { offen = null; };

/** Escape wirkt wie ein Tipp neben das Blatt. */
export function schliesseMitEscape(ereignis) {
  if (ereignis.key === 'Escape') document.querySelector('.abdeckung')?.click();
}
