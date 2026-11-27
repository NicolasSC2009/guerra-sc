#!/usr/bin/env python3
"""Serve dist/ com uma CSP restritiva, para testar o build estatico como
ficaria num iframe com CSP (sem 'unsafe-inline' / 'unsafe-eval').
Uso: python3 tools/serve_csp.py [porta] [--relaxed]
--relaxed adiciona 'unsafe-inline' so em style-src (o minimo que o cliente
atual precisa; ver README)."""
import functools, http.server, os, sys

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "dist")
port = int(next((a for a in sys.argv[1:] if a.isdigit()), "8791"))
style = "'self' 'unsafe-inline'" if "--relaxed" in sys.argv else "'self'"
CSP = ("default-src 'none'; script-src 'self'; worker-src 'self'; "
       f"style-src {style}; img-src 'self' data: blob:; font-src 'self'; "
       "connect-src 'self'; base-uri 'none'; form-action 'none'")

class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Content-Security-Policy", CSP)
        super().end_headers()
    def log_message(self, *a):
        pass

print("CSP:", CSP)
http.server.ThreadingHTTPServer(("127.0.0.1", port), functools.partial(H, directory=ROOT)).serve_forever()
