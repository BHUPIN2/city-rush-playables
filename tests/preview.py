"""Serve just the release entries with the Playables host's CSP for local checks."""
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from zipfile import ZipFile
import sys
from pathlib import Path
bundle=Path(__file__).resolve().parents[1]/"release"/"City-Rush-Playables.zip"
csp=("default-src 'none'; script-src 'report-sample' 'self' 'unsafe-eval' 'unsafe-inline' blob: "
     "https://www.youtube.com/game_api/v0 https://www.youtube.com/game_api/v0/ "
     "https://www.youtube.com/game_api/v1 https://www.youtube.com/game_api/v1/; object-src 'none'; "
     "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' blob: data:; "
     "media-src 'self' blob:; font-src 'self' data: https://fonts.googleapis.com https://fonts.gstatic.com; "
     "connect-src 'self' blob: data:; sandbox allow-pointer-lock allow-same-origin allow-scripts; "
     "base-uri 'self'; manifest-src 'self'; worker-src 'self' blob:")
class Preview(BaseHTTPRequestHandler):
    def do_GET(self):
        name=self.path.split('?')[0].lstrip('/') or 'index.html'
        if name not in ('index.html','game.js'):
            self.send_error(404)
            return
        with ZipFile(bundle) as z:
            content=z.read(name)
        self.send_response(200)
        self.send_header('Content-Type',('text/html' if name=='index.html' else 'text/javascript')+'; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Security-Policy',csp)
        self.send_header('Content-Length',str(len(content)))
        self.end_headers()
        self.wfile.write(content)
if __name__=='__main__':
    ThreadingHTTPServer(('127.0.0.1',int(sys.argv[1]) if len(sys.argv)>1 else 8256),Preview).serve_forever()
