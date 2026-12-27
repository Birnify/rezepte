// Die Klammern `{…}` und `{=…}` löst eine einzige Funktion auf: die der App.
import './app-module.mjs';

export const { ohneKlammern, loeseKlammern } = await import('../app/js/modell/klammern.js');
