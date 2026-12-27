// „Stand zurücksetzen" im Startskript von index.html: Nichts wird gelöscht, was nicht vorher aufgehoben ist.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const SKRIPT = readFileSync(new URL('../index.html', import.meta.url), 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const PLATZ = 'rezepte.zustand';

/** Fehlerseite zeigen und „Stand zurücksetzen" tippen; `voll`: Der Speicher nimmt nichts mehr an. */
function setzeZurueck(speicher, voll = false) {
  const element = (name) => ({
    name, children: [], focus() {}, remove() {},
    appendChild(k) { this.children.push(k); },
    querySelectorAll() { return this.children.flatMap((k) => [...(k.name === 'button' ? [k] : []), ...k.querySelectorAll()]); }
  });
  const document = { body: element('body'), createElement: element, addEventListener() {} };
  const window = { addEventListener() {} };
  const localStorage = {
    getItem: (k) => speicher[k] ?? null,
    setItem: (k, w) => { if (voll) throw new Error('voll'); speicher[k] = w; },
    removeItem: (k) => { delete speicher[k]; }
  };
  let geladen = 0;
  new Function('window', 'document', 'navigator', 'location', 'localStorage', 'setInterval', 'PerformanceObserver', SKRIPT)(
    window, document, {}, { reload: () => { geladen++; } }, localStorage, () => 0, undefined
  );
  window.appStart.zeige('start');
  document.body.querySelectorAll().find((k) => k.textContent === 'Stand zurücksetzen').onclick();
  assert.equal(geladen, 1);
  return speicher;
}

test('der alte Stand liegt danach beiseite, früher Beiseitegelegtes bleibt', () => {
  assert.deepEqual(setzeZurueck({ [PLATZ]: 'neu' }), { [`${PLATZ}.defekt`]: 'neu' });
  assert.deepEqual(
    setzeZurueck({ [PLATZ]: 'neu', [`${PLATZ}.defekt`]: 'alt', [`${PLATZ}.defekt.2`]: 'älter' }),
    { [`${PLATZ}.defekt`]: 'alt', [`${PLATZ}.defekt.2`]: 'älter', [`${PLATZ}.defekt.3`]: 'neu' }
  );
});

test('misslingt die Kopie, bleibt der Stand, wo er ist', () => {
  assert.deepEqual(setzeZurueck({ [PLATZ]: 'neu' }, true), { [PLATZ]: 'neu' });
});

/**
 * Eine Seite, die unter einem Service Worker startet. `neu`: Zustand einer wartenden oder ladenden Fassung, sonst keine;
 * `sitzung` überlebt das Neuladen; `offline`: Die Frage nach einer neuen Fassung scheitert.
 */
async function starte({ neu, sitzung = {}, offline, gesteuert = true, ohneMerker } = {}) {
  const horcher = {};
  const uhren = [];
  const s = { nachrichten: [], geladen: 0, sitzung };
  const element = (name) => ({
    name, children: [], focus() {}, remove() { document.body.children = document.body.children.filter((k) => k !== this); },
    appendChild(k) { this.children.push(k); }, querySelectorAll: () => []
  });
  const document = { body: element('body'), createElement: element, addEventListener() {} };
  const window = { addEventListener: (art, tun) => { horcher[art] = tun; } };
  const fassung = neu && {
    state: neu, postMessage: (n) => { s.nachrichten.push(n); }, addEventListener: (_, tun) => { s.zustand = (z) => { fassung.state = z; tun(); }; }
  };
  const stelle = {
    update: async () => { if (offline) throw new Error('offline'); },
    waiting: neu === 'installed' ? fassung : null, installing: neu === 'installing' ? fassung : null
  };
  const serviceWorker = {
    controller: gesteuert ? {} : null, getRegistration: async () => stelle,
    addEventListener: (art, tun) => { horcher[art] = tun; }
  };
  const sessionStorage = ohneMerker ? undefined : {
    getItem: (k) => sitzung[k] ?? null, setItem: (k, w) => { sitzung[k] = w; }, removeItem: (k) => { delete sitzung[k]; }
  };
  new Function('window', 'document', 'navigator', 'location', 'localStorage', 'sessionStorage', 'setInterval', 'clearInterval', 'setTimeout', 'PerformanceObserver', SKRIPT)(
    window, document, { serviceWorker }, { reload: () => { s.geladen++; } }, { getItem: () => null }, sessionStorage,
    (tun) => { s.sekunde = tun; }, () => {}, (tun) => { uhren.push(tun); }, undefined
  );
  const warte = () => new Promise((fertig) => { setImmediate(fertig); });
  return Object.assign(s, {
    app: window.appStart,
    modulfehler: async () => { horcher.error({ target: window }); await warte(); },
    zeitUm: () => { uhren.forEach((tun) => tun()); },
    wechsel: () => horcher.controllerchange?.(),
    seite: () => document.body.children.at(-1)?.className ?? null
  });
}

test('scheitert der Start, übernimmt er einmal von selbst die wartende Fassung, ohne Fehlerseite', async () => {
  const s = await starte({ neu: 'installed' });
  await s.modulfehler();
  s.app.geladen(); // meldet der Browser auch nach einem Modulfehler
  await s.modulfehler();
  assert.deepEqual([s.nachrichten, s.seite(), s.geladen], [['uebernehmen'], null, 0]);
  s.wechsel();
  assert.equal(s.geladen, 1);
  assert.equal(Object.keys(s.sitzung).length, 1);
  // Scheitert auch der nächste Start, kommt die Fehlerseite; es gibt keine Schleife.
  const zwei = await starte({ neu: 'installed', sitzung: s.sitzung });
  await zwei.modulfehler();
  assert.deepEqual([zwei.nachrichten, zwei.seite(), zwei.geladen], [[], 'stoerung start', 0]);
  // Nach einem gelungenen Start ist der Versuch wieder frei.
  (await starte({ sitzung: s.sitzung })).app.fertig();
  assert.deepEqual(s.sitzung, {});
});

test('auch nach der Zeitgrenze; eine noch ladende Fassung wird abgewartet', async () => {
  const s = await starte({ neu: 'installing' });
  for (let i = 0; i < 10; i++) s.sekunde();
  await new Promise((fertig) => { setImmediate(fertig); });
  assert.deepEqual([s.nachrichten, s.seite()], [[], null]);
  s.zustand('installed');
  assert.deepEqual(s.nachrichten, ['uebernehmen']);
});

test('die Fehlerseite kommt wie bisher: keine neue Fassung, ohne Netz, verworfen, zu langsam, ohne Merker', async () => {
  for (const [lage, danach] of [
    [{}], [{ offline: true }], [{ neu: 'installing' }, (s) => s.zustand('redundant')], [{ neu: 'installing' }, (s) => s.zeitUm()],
    [{ neu: 'installed', ohneMerker: true }]
  ]) {
    const s = await starte(lage);
    await s.modulfehler();
    danach?.(s);
    assert.deepEqual([s.seite(), s.geladen, s.nachrichten], ['stoerung start', 0, []], JSON.stringify(lage));
  }
});

test('ohne Service Worker bleibt es beim Erstbesuch, sofort und ohne Versuch', async () => {
  const s = await starte({ gesteuert: false });
  s.app.gescheitert(true);
  assert.equal(s.seite(), 'stoerung erstbesuch');
  assert.deepEqual(s.sitzung, {});
});

test('kommt die App während des Versuchs doch noch, bleibt sie ungestört', async () => {
  const s = await starte({ neu: 'installing' });
  await s.modulfehler();
  s.app.fertig();
  s.zustand('installed');
  s.wechsel();
  s.zeitUm();
  assert.deepEqual([s.nachrichten, s.geladen, s.seite()], [[], 0, null]);
});
