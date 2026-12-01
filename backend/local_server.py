"""Tiny offline HTTP server used inside the mobile app.

The Flutter app starts Python on the phone, Python runs this server on
127.0.0.1 and the Dart side talks to it. Nothing leaves the device.
Only the standard library is used on purpose (no FastAPI/uvicorn), so there
are no compiled dependencies to ship inside the APK.

    GET  /health   -> {"ok": true}
    POST /solve    -> body {"method": "...", "inputs": {...}}  ->  backend.service.solve()
"""
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from backend.service import available_methods, solve


class _Handler(BaseHTTPRequestHandler):
    def _send(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False, allow_nan=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/health":
            self._send(200, {"ok": True, "methods": available_methods()})
        else:
            self._send(404, {"ok": False, "error": "Not found"})

    def do_POST(self):
        if self.path != "/solve":
            self._send(404, {"ok": False, "error": "Not found"})
            return
        try:
            length = int(self.headers.get("Content-Length") or 0)
            request = json.loads(self.rfile.read(length) or b"{}")
            if not isinstance(request, dict):
                raise ValueError("Request body must be a JSON object")
        except ValueError as e:
            self._send(400, {"ok": False, "error": f"Bad request: {e}"})
            return
        self._send(200, solve(request.get("method"), request.get("inputs") or {}))

    def log_message(self, *args):      # keep the device log quiet
        pass


def make_server(port: int, host: str = "127.0.0.1") -> ThreadingHTTPServer:
    return ThreadingHTTPServer((host, port), _Handler)


def serve(port: int) -> None:
    make_server(port).serve_forever()
