"""Lokaler Teststart: python app/test/server.py  ->  http://localhost:8791/
Liefert app/ aus; daten.json kommt aus app/test/, bilder/ aus dem Projekt (falls vorhanden)."""
import functools, http.server, pathlib

TEST = pathlib.Path(__file__).resolve().parent
APP = TEST.parent


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript', '.webmanifest': 'application/manifest+json'}

    def translate_path(self, path):
        rein = path.split('?')[0].split('#')[0]
        if rein == '/daten.json':
            return str(TEST / 'daten.json')
        if rein.startswith('/bilder/'):
            self.directory = str(APP.parent)
        else:
            self.directory = str(APP)
        return super().translate_path(path)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


http.server.ThreadingHTTPServer(('127.0.0.1', 8791), functools.partial(Handler, directory=str(APP))).serve_forever()
