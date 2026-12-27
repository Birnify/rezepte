// QR-Code: Vergleich mit Mustern eines fremden Erzeugers (qr-muster.json) und mit Zahlen aus der Norm.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import './umgebung.mjs';

const { qrCode, pruefBytes } = await import('../js/dienste/qr.js');
const { klein, muster } = JSON.parse(readFileSync(new URL('./qr-muster.json', import.meta.url), 'utf8'));

/** Derselbe Text wie beim Erzeugen der Muster. */
const text = (n) => `https://birnify.github.io/rezepte/#/uebernahme/1p${'Ab0-_xYz9Qk'.repeat(400)}`.slice(0, n);
const sha = (bild) => createHash('sha256').update(bild.flat().map(Number).join('')).digest('hex').slice(0, 32);

test('Prüfbytes: das Beispiel „HELLO WORLD" aus der Norm (1-M)', () => {
  assert.deepEqual(pruefBytes([32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17], 10), [196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
});

test('ein kleiner Code Feld für Feld, mit Umlauten', () => {
  const bild = qrCode('Grüße', { stufe: 'M', groesse: 1, maske: 3 });
  assert.deepEqual(bild.map((zeile) => zeile.map((an) => (an ? '#' : '.')).join('')), klein);
});

test('alle 40 Größen in allen vier Stufen, bis zum letzten Byte gefüllt, und alle acht Masken', () => {
  assert.equal(new Set(muster.map(([g, s]) => g + s)).size, 160);
  assert.equal(new Set(muster.map(([, , m]) => m)).size, 8);
  for (const [groesse, stufe, maske, laenge, soll] of muster) {
    assert.equal(sha(qrCode(text(laenge), { stufe, groesse, maske })), soll, `Größe ${groesse}-${stufe}, Maske ${maske}, ${laenge} Zeichen`);
  }
});

test('ohne Vorgabe: kleinste Größe, und was sie an Fehlerkorrektur hergibt', () => {
  const groesse = (n) => (qrCode(text(n)).length - 17) / 4;
  assert.deepEqual([17, 18, 32, 1091, 1092].map(groesse), [1, 2, 2, 23, 24]);
  // Stufe und Maske stehen neben der Suchmarke: Der Code muss einem der acht Muster in Stufe Q gleichen, nicht L.
  const bild = JSON.stringify(qrCode(text(20)));
  assert.ok(Array.from({ length: 8 }, (_, maske) => JSON.stringify(qrCode(text(20), { stufe: 'Q', groesse: 2, maske }))).includes(bild));
});

test('zu lang für jeden Code: null', () => {
  assert.notEqual(qrCode(text(2953)), null);
  assert.equal(qrCode(text(2954)), null);
});
