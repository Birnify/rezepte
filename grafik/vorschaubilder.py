"""Erzeugt die Vorschaubilder der Rezeptfotos: bilder/<pfad>.jpg -> bilder/klein/<pfad>.jpg, dazu bilder/klein/farben.json.

Aufruf im Projektordner: python grafik/vorschaubilder.py
Braucht Pillow. Nach jedem neuen oder ausgetauschten Foto laufen lassen; unveränderte Fotos ergeben dieselben Dateien.
Die kürzere Kante misst 252 px (84 px in der Liste bei dreifacher Auflösung), die Seitenverhältnisse bleiben.
farben.json nennt je Foto die mittlere Farbe; werkzeug/bauen.mjs schreibt sie als `bildfarbe` in daten.json.
"""
import io
import json
import pathlib

from PIL import Image, ImageCms, ImageOps

KANTE = 252
HOECHSTENS = 15 * 1024
BILDER = pathlib.Path(__file__).resolve().parent.parent / 'bilder'
KLEIN = BILDER / 'klein'


def lies(pfad):
    bild = ImageOps.exif_transpose(Image.open(pfad))
    profil = bild.info.get('icc_profile')
    if profil and bild.mode == 'RGB':  # das Profil fällt weg, die Farben sollen bleiben
        bild = ImageCms.profileToProfile(bild, ImageCms.ImageCmsProfile(io.BytesIO(profil)), ImageCms.createProfile('sRGB'))
    return bild.convert('RGB')


def verkleinert(bild):
    faktor = KANTE / min(bild.size)
    return bild if faktor >= 1 else bild.resize([round(x * faktor) for x in bild.size], Image.LANCZOS)


def als_jpeg(bild):
    """So gut wie möglich, aber höchstens 15 KB."""
    for guete in range(84, 38, -4):
        puffer = io.BytesIO()
        bild.save(puffer, 'JPEG', quality=guete, optimize=True, progressive=True)
        if puffer.tell() <= HOECHSTENS:
            break
    return puffer.getvalue()


def schreibe(pfad, inhalt):
    """Nur, wenn sich etwas ändert: OneDrive und Git bleiben ruhig."""
    if pfad.exists() and pfad.read_bytes() == inhalt:
        return False
    pfad.parent.mkdir(parents=True, exist_ok=True)
    pfad.write_bytes(inhalt)
    return True


def main():
    farben, summe, neu = {}, 0, 0
    quellen = sorted(p for p in BILDER.rglob('*.jpg') if KLEIN not in p.parents)
    for quelle in quellen:
        name = quelle.relative_to(BILDER)
        klein = verkleinert(lies(quelle))
        daten = als_jpeg(klein)
        neu += schreibe(KLEIN / name, daten)
        summe += len(daten)
        farben[f'bilder/{name.as_posix()}'] = '#%02x%02x%02x' % klein.resize((1, 1), Image.BOX).getpixel((0, 0))
    schreibe(KLEIN / 'farben.json', (json.dumps(farben, indent=2, ensure_ascii=False) + '\n').encode('utf8'))
    verwaist = [p for p in KLEIN.rglob('*.jpg') if not (BILDER / p.relative_to(KLEIN)).exists()]
    print(f'{len(quellen)} Vorschaubilder, {summe / 1024:.0f} KB, {neu} neu geschrieben.')
    for p in verwaist:
        print(f'Ohne großes Foto (kann weg): {p.relative_to(BILDER.parent).as_posix()}')


if __name__ == '__main__':
    main()
