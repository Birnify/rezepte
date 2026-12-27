"""Misst ein Fenster für kartenprobe.mjs: python kartenprobe.py < auftrag.json > ergebnis.json (Playwright, Chrome)."""
import json
import pathlib
import sys
from playwright.sync_api import sync_playwright

auftrag = json.loads(sys.stdin.buffer.read().decode('utf-8'))
fenster = auftrag['fenster']
stil = '.probe-rueckgaengig .farbblock { min-height: 48px; }'
if fenster.get('unten'):
    stil += f":root {{ --unten: {fenster['unten']}px !important; }}"
if auftrag['reserve']:
    # So viel schmaler ist der Text gesetzt, falls die Schrift des iPhones breiter läuft als die hier.
    stil += f".kochkarte-innen {{ max-width: {100 - auftrag['reserve']}%; }}"
if auftrag['schrift']:
    stil += f"body {{ font-family: '{auftrag['schrift']}' !important; }}"

with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome')
    seite = browser.new_context(viewport={'width': fenster['breite'], 'height': fenster['hoehe']},
                                service_workers='block', locale='de-DE').new_page()
    seite.goto(auftrag['adresse'], wait_until='domcontentloaded', timeout=120_000)
    if auftrag['schrift']:
        seite.add_style_tag(url=f"https://fonts.googleapis.com/css2?family={auftrag['schrift']}:wght@400;600&display=block")
    seite.add_style_tag(content=stil)
    seite.evaluate("async (s) => { if (s) await Promise.all([400, 600].map((g) => document.fonts.load(`${g} 34px '${s}'`))); }", auftrag['schrift'])
    messung = pathlib.Path(__file__).with_name('kartenprobe-seite.js').read_text('utf-8')
    messung = messung[messung.index('async ('):]
    ergebnis = seite.evaluate(messung, {'faelle': auftrag['faelle'], 'nur': auftrag['nur']})
    browser.close()
sys.stdout.buffer.write(json.dumps(ergebnis).encode('utf-8'))
