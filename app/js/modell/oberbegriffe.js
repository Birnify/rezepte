// Oberbegriffe der Suche: Wer „Fisch" sucht, findet auch Lachs. Gemeint sind Wortanfänge in Titeln, Teilen und Zutaten;
// ein Begriff mit zwei Buchstaben („Ei") nur als ganzes Wort (sonst käme Eiswasser mit); deshalb „Rinder" statt „Rind" (sonst käme die Parmesanrinde mit).
// Bei Fisch und Fleisch zählt nur das Stück selbst: siehe NUR_ALS_STUECK.
const FISCH = ['Lachs', 'Räucherlachs', 'Forelle', 'Kabeljau', 'Thunfisch', 'Garnelen'];
const GEFLUEGEL = ['Huhn', 'Hühner', 'Hähnchen', 'Maishähnchen', 'Gans', 'Ente', 'Entenbrust', 'Pute', 'Chicken'];
const NUDELN = ['Pasta', 'Nudel', 'Spaghetti', 'Spaghettoni', 'Tagliatelle', 'Lasagne', 'Cannelloni', 'Ravioli', 'Raviolo', 'Tortellini', 'Spätzle', 'Schupfnudel', 'Gnocchi'];

export const OBERBEGRIFFE = {
  Fisch: FISCH,
  Meeresfrüchte: ['Garnelen', 'Muscheln', 'Tintenfisch'],
  Geflügel: GEFLUEGEL,
  Fleisch: ['Rinder', 'Rindfleisch', 'Hackfleisch', 'Bolognese', 'Kalbs', 'Schweine', 'Wildschwein', 'Lamm', 'Steak', 'Entrecôte', 'Ochsen', 'Spareribs', 'Kasseler', ...GEFLUEGEL],
  Nudeln: NUDELN,
  Pasta: NUDELN,
  Pilze: ['Champignons', 'Steinpilze', 'Kräuterseitlinge', 'Shiitake', 'Pfifferlinge'],
  Käse: ['Parmesan', 'Parmigiano', 'Pecorino', 'Mozzarella', 'Emmentaler', 'Appenzeller', 'Bergkäse', 'Camembert', 'Feta', 'Halloumi', 'Provolone', 'Burrata', 'Ricotta', 'Mascarpone'],
  Kohl: ['Rotkohl', 'Grünkohl', 'Blumenkohl', 'Weißkohl', 'Wirsing', 'Rosenkohl'],
  Beeren: ['Himbeeren', 'Erdbeeren', 'Blaubeeren', 'Heidelbeeren', 'Johannisbeeren'],
  Nüsse: ['Walnüsse', 'Haselnüsse', 'Mandeln', 'Cashewkerne', 'Erdnüsse', 'Pinienkerne'],
  Soße: ['Sauce', 'Jus'],
  Eier: ['Ei', 'Eigelb', 'Eiweiß', 'Eimasse', 'Vollei']
};

/** Diese Begriffe meinen das Stück auf dem Teller. Ein Fond, ein Fett oder eine Sauce daraus macht noch kein Fleischgericht. */
export const NUR_ALS_STUECK = ['Fisch', 'Meeresfrüchte', 'Geflügel', 'Fleisch'];
/** Wortenden von Zutaten, die nur würzen oder binden, und von Wörtern, die nur so klingen („Fleischtomaten"). */
export const KEIN_STUECK = ['Fond', 'Brühe', 'Schmalz', 'Fett', 'Sauce', 'Soße', 'Jus', 'Paste', 'Gewürz', 'Pulver', 'Saft',
  'Knochen', 'Karkassen', 'Fuß', 'Gräten', 'Tomaten', 'Fruchtfleisch', 'Pfanne'];
export const OHNE_TIER = ['vegan', 'vegetarisch'];
