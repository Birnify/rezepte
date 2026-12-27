const svg = (w, h, box, inhalt, strich = 2, farbe = 'currentColor') =>
  `<svg aria-hidden="true" width="${w}" height="${h}" viewBox="${box}" fill="none" stroke="${farbe}" `
  + `stroke-width="${strich}" stroke-linecap="round" stroke-linejoin="round">${inhalt}</svg>`;

// Reiter sind Orte, Aktionen Handlungen: Kein Symbol kommt in beiden vor.
const REITER = {
  rezepte: '<path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3z"/><path d="M9 9h6M9 13h6"/>',
  plan: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  einkauf: '<path d="M4 5h2l2 11h10l2-8H7"/><circle cx="10" cy="20" r="1"/><circle cx="17" cy="20" r="1"/>'
};
const AKTIONEN = {
  kaufen: '<path d="M5 8h14l-1 11a2 2 0 01-2 1.8H8a2 2 0 01-2-1.8z"/><path d="M9 8V6.5a3 3 0 016 0V8M12 11.5v5M9.5 14h5"/>',
  einplanen: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4M12 12.5v5M9.5 15h5"/>',
  termin: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  kochen: '<path d="M5 11h14v5a4 4 0 01-4 4H9a4 4 0 01-4-4z"/><path d="M3 11h18M9 7c0-1.5 1.5-1.5 1.5-3M13.5 7c0-1.5 1.5-1.5 1.5-3"/>',
  bring: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
  picnic: '<path d="M5 9h14l-1.5 10a2 2 0 01-2 1.7h-7a2 2 0 01-2-1.7z"/><path d="M9 9l3-5 3 5"/>',
  zurueck: '<path d="M15 5l-7 7 7 7"/>',
  weiter: '<path d="M9 5l7 7-7 7"/>',
  rueckgaengig: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>',
  runter: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  fertig: '<path d="M5 12l5 5 9-10"/>',
  wegwerfen: '<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12a1.5 1.5 0 001.5 1.4h5.4a1.5 1.5 0 001.5-1.4L17 7M10.3 11v5.5M13.7 11v5.5"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  geplant: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4M8.5 15l2.5 2.5 4.5-4.5"/>',
  uebertragen: '<path d="M7 8h11M14.5 4.5L18 8l-3.5 3.5M17 16H6M9.5 12.5L6 16l3.5 3.5"/>',
  tonaus: '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M17 9.5l5 5M22 9.5l-5 5"/>',
  speichern: '<path d="M12 15V4M7.5 8L12 3.5 16.5 8M6 11H5v9h14v-9h-1"/>',
  kopieren: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V7a3 3 0 00-3-3H7a3 3 0 00-3 3v6a3 3 0 003 3h1"/>',
  qrcode: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18v2M18 18h2v2h-2z"/>',
  teilen: '<path d="M12 15V4M7.5 8L12 3.5 16.5 8M6 11H5v9h14v-9h-1"/>',
  uebernehmen: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
  ordner: '<path d="M4 7a2 2 0 012-2h4l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H6a2 2 0 01-2-2z"/>'
};

export const reiterSymbol = (name, aktiv) => svg(24, 24, '0 0 24 24', REITER[name], aktiv ? 2.4 : 1.8);
export const aktionsSymbol = (name, haupt) => svg(20, 20, '0 0 24 24', { ...REITER, ...AKTIONEN }[name], haupt ? 2.2 : 1.8);
/** Am Anfang einer Zeile, auch nur zur Kennzeichnung: 24 px. */
export const zeilenSymbol = (name) => svg(24, 24, '0 0 24 24', { ...REITER, ...AKTIONEN }[name], 1.8);
export const warnung = svg(22, 22, '0 0 24 24', '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>', 2);
export const ofen = svg(22, 22, '0 0 24 24', '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 9h16M8 6.5h.01M12 6.5h.01M7.5 12.5h9v4.5h-9z"/>', 1.8);
export const zuHause = svg(24, 24, '0 0 24 24', '<path d="M4 11l8-7 8 7M6 9.5V20h12V9.5"/>', 1.8);
/** Führt aus der App hinaus. */
export const hinaus = svg(22, 22, '0 0 24 24', '<path d="M8 16L18 6M10 6h8v8"/>', 2);
export const lupe = svg(18, 18, '0 0 18 18', '<circle cx="8" cy="8" r="6"/><path d="M13 13l4 4"/>', 2);
export const pfeilRechts = svg(10, 16, '0 0 10 16', '<path d="M2 2l6 6-6 6"/>', 2);
export const pfeilLinks = svg(10, 16, '0 0 10 16', '<path d="M8 2L2 8l6 6"/>', 2.2);
export const kreuz = svg(14, 14, '0 0 20 20', '<path d="M3 3l14 14M17 3L3 17"/>', 2.4);
export const liste = svg(18, 15, '0 0 22 18', '<path d="M7 3h13M7 9h13M7 15h13M2 3h.01M2 9h.01M2 15h.01"/>', 2.2);
export const uhr = svg(20, 20, '0 0 22 22', '<circle cx="11" cy="12" r="8"/><path d="M11 8v4l3 2M8 1.5h6"/>', 2.2);
/** Eine Servierglocke: die Karte zwischen zwei Gängen. */
export const glocke = svg(22, 22, '0 0 24 24', '<path d="M4.5 16a7.5 7.5 0 0115 0z"/><path d="M3 19.5h18M12 8.5V6.5M10.8 5.5h2.4"/>', 2);
export const teilenSymbol = svg(18, 20, '0 0 20 22', '<path d="M10 14V2M5.5 6L10 1.5 14.5 6M4 10H3a1 1 0 00-1 1v8a1 1 0 001 1h14a1 1 0 001-1v-8a1 1 0 00-1-1h-1"/>', 2);
export const tonAn = svg(22, 22, '0 0 24 24', '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11"/>', 1.8);
export const stern = '<svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3.8l2.6 5.2 5.7.8-4.1 4 1 5.7-5.2-2.7-5.2 2.7 1-5.7-4.1-4 5.7-.8z"/></svg>'; // Farben: app.css
export const stift = svg(22, 22, '0 0 24 24', '<path d="M5 19l1-4L16.5 4.5l3 3L9 18z"/>', 1.8);
export const haken = svg(16, 12, '0 0 18 14', '<path d="M2 7l5 5L16 2"/>', 2.6, '#FFFFFF');
