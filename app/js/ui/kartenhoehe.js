// Eine Rezeptkarte der Übersicht bleibt 100 px hoch: Passt ihr Text nicht neben das Foto, bekommt der Untertitel eine Zeile
// (`knapp`), zur Not keine (`ohneunter`). Wie viele Zeilen Name und Zeit brauchen, weiß erst der Browser.
const PLATZ = 85; // Höhe des Fotos; die 1 px mehr fallen in der Karte nicht auf

let breite = 0;
const wache = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(([{ contentRect }]) => {
  if (contentRect.width !== breite) passeKartenAn();
});

/** Erst alles messen, dann alles ändern: sonst rechnete der Browser die Seite je Karte neu. */
export function passeKartenAn() {
  const treffer = document.querySelector('#treffer');
  if (!treffer) return;
  breite = treffer.clientWidth;
  let texte = [...treffer.querySelectorAll('.rezeptzeile .zeile-text')];
  texte.forEach((t) => t.classList.remove('knapp', 'ohneunter'));
  for (const stufe of ['knapp', 'ohneunter']) {
    texte = texte.filter((t) => t.offsetHeight > PLATZ);
    texte.forEach((t) => t.classList.add(stufe));
  }
}

/** Nach jedem Zeichnen der Seite: anpassen und bei neuer Breite noch einmal. */
export function beobachteKarten() {
  passeKartenAn();
  wache?.disconnect();
  const treffer = document.querySelector('#treffer');
  if (treffer) wache?.observe(treffer);
}
