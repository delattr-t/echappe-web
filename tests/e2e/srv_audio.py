"""Faux serveur audio pour les tests de parcours.  python3 srv_audio.py PORT MODE
MODE : 1 = CORS complet ; 0 = sans CORS ; range = CORS sauf quand la requête porte un en-tête Range (règle R2 sans « Range »)."""
import sys, http.server
MP3 = open(__file__.rsplit("/", 1)[0] + "/../../.superpowers/ref.mp3", "rb").read() if False else open("/home/claude/proto/ref.mp3", "rb").read()
COURT = open("/home/claude/proto/court.mp3", "rb").read()
MODE = sys.argv[2]
class H(http.server.BaseHTTPRequestHandler):
    def _h(self):
        self.send_response(200); self.send_header("Content-Type", "audio/mpeg"); self.send_header("Content-Length", str(len(MP3)))
        if MODE == "1" or (MODE == "range" and "Range" not in self.headers): self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
    def do_HEAD(self): self._h()
    def do_GET(self):
        if self.path.endswith("-a.mp3"):  # briques de noms corrigés pas encore en ligne
            self.send_response(404); self.send_header("Content-Length", "0"); self.send_header("Access-Control-Allow-Origin", "*"); self.end_headers(); return
        if "/briques/" in self.path:  # les briques durent une seconde
            self.send_response(200); self.send_header("Content-Type", "audio/mpeg"); self.send_header("Content-Length", str(len(COURT)))
            if MODE == "1": self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers(); self.wfile.write(COURT); return
        self._h(); self.wfile.write(MP3)
    def do_OPTIONS(self):
        self.send_response(204)
        if MODE == "1": self.send_header("Access-Control-Allow-Origin", "*"); self.send_header("Access-Control-Allow-Headers", "Range"); self.send_header("Access-Control-Allow-Methods", "GET, HEAD")
        self.end_headers()
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1])), H).serve_forever()
