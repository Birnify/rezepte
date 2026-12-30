// Das Werkzeug `werkzeug/ablauf.mjs` spielt jedes Rezept bis zum Ende durch, auch wenn es mit einer Wartezeit endet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ablauf = (...args) => spawnSync(process.execPath, [fileURLToPath(new URL('../../werkzeug/ablauf.mjs', import.meta.url)), ...args], { encoding: 'utf8' });

test('Ablauf mit Uhrzeiten, Störungen und Stellen zum Ansehen', () => {
  const { stdout, status, stderr } = ablauf('butter-chicken-aus-dem-ofen');
  assert.equal(status, 0, stderr);
  assert.match(stdout, /## Alles nach Plan\n0:00 {2}\S+\/s\d\d /);
  assert.match(stdout, /## Selbst ansehen\n- Pausen: /);
  assert.match(stdout, /## Koch braucht doppelt so lange/);
});

test('Ein Rezept, das mit einer Wartezeit endet, kommt zum Ende', () => {
  const { stdout, status, stderr } = ablauf('tzatziki-leicht', '--kurz');
  assert.equal(status, 0, stderr);
  assert.match(stdout, /Pause bis \d+:\d\d\n\d+:\d\d {2}FERTIG/);
  assert.doesNotMatch(stdout, /Störung/);
});

test('Ohne Rezept steht der Aufruf da', () => {
  const { status, stderr } = ablauf();
  assert.equal(status, 1);
  assert.match(stderr, /^Aufruf: /);
});
