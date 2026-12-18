import sys, http.server
MP3=open("/home/claude/proto/ref.mp3","rb").read(); CORS=sys.argv[2]=="1"
class H(http.server.BaseHTTPRequestHandler):
    def _h(self):
        self.send_response(200); self.send_header("Content-Type","audio/mpeg"); self.send_header("Content-Length",str(len(MP3)))
        if CORS: self.send_header("Access-Control-Allow-Origin","*")
        self.end_headers()
    def do_HEAD(self): self._h()
    def do_GET(self): self._h(); self.wfile.write(MP3)
    def log_message(self,*a): pass
http.server.ThreadingHTTPServer(("127.0.0.1",int(sys.argv[1])),H).serve_forever()
