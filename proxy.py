#!/usr/bin/env python3
"""
Aloren — Локальный сервер для проверки сайта в точности как на Vercel.
Эмулирует /api/status и /api/chat, читая NVIDIA_API_KEY из окружения или файла .env.local.

Запуск:
    NVIDIA_API_KEY="nvapi-..." python3 proxy.py
После запуска откройте:
    http://127.0.0.1:8787
"""

import http.server
import json
import os
import socketserver
import urllib.error
import urllib.request

HOST = "127.0.0.1"
PORT = 8787
UPSTREAM_CHAT = "https://integrate.api.nvidia.com/v1/chat/completions"


def load_api_key() -> str:
    key = os.environ.get("NVIDIA_API_KEY", "").strip()
    if key:
        return key
    for env_file in (".env.local", ".env"):
        if os.path.exists(env_file):
            with open(env_file, "r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if line.startswith("NVIDIA_API_KEY="):
                        return line.split("=", 1)[1].strip().strip('"').strip("'")
    return ""


class AlorenLocalHandler(http.server.SimpleHTTPRequestHandler):
    def _send_cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")

    def do_OPTIONS(self):
        self.send_response(204)
        self._send_cors()
        self.end_headers()

    def do_GET(self):
        if self.path == "/api/status":
            configured = bool(load_api_key())
            payload = json.dumps({"configured": configured, "provider": "nvidia-nim"}).encode("utf-8")
            self.send_response(200)
            self._send_cors()
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(payload)
            return
        super().do_GET()

    def do_POST(self):
        if self.path not in ("/api/chat", "/v1/chat/completions"):
            self.send_error(404, "Unknown endpoint")
            return

        length = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(length) if length > 0 else b""

        auth = self.headers.get("Authorization")
        if not auth:
            key = load_api_key()
            if not key:
                err = json.dumps({"error": "NVIDIA_API_KEY не задан в окружении или .env.local"}).encode("utf-8")
                self.send_response(503)
                self._send_cors()
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                self.wfile.write(err)
                return
            auth = f"Bearer {key}"

        req = urllib.request.Request(
            UPSTREAM_CHAT,
            data=body,
            headers={
                "Content-Type": "application/json",
                "Accept": "text/event-stream, application/json",
                "Authorization": auth,
            },
            method="POST",
        )

        try:
            with urllib.request.urlopen(req, timeout=180) as resp:
                self.send_response(resp.status)
                self._send_cors()
                self.send_header("Content-Type", resp.headers.get("Content-Type", "text/event-stream"))
                self.send_header("Cache-Control", "no-cache")
                self.end_headers()
                while True:
                    chunk = resp.read(256)
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    self.wfile.flush()
        except urllib.error.HTTPError as e:
            err_body = e.read()
            self.send_response(e.code)
            self._send_cors()
            self.send_header("Content-Type", e.headers.get("Content-Type", "application/json"))
            self.end_headers()
            self.wfile.write(err_body)
        except Exception as e:
            msg = json.dumps({"error": str(e)}).encode("utf-8")
            self.send_response(502)
            self._send_cors()
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(msg)


class ThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True


if __name__ == "__main__":
    has_key = "OK" if load_api_key() else "НЕ ЗАДАН (демо-режим)"
    print(f"Aloren запущен: http://{HOST}:{PORT} | NVIDIA_API_KEY: {has_key}")
    with ThreadingHTTPServer((HOST, PORT), AlorenLocalHandler) as httpd:
        httpd.serve_forever()
