#!/usr/bin/env python3
"""
Aloren — Локальный сервер для проверки сайта в точности как на Vercel.
Эмулирует /api/status, /api/chat (NVIDIA NIM + Google AI Studio), /api/image и /api/search (TinyFish).

Запуск:
    NVIDIA_API_KEY="nvapi-..." GEMINI_API_KEY="..." AGNES_API_KEY="..." TINYFISH_API_KEY="sk-tinyfish_..." python3 proxy.py
После запуска откройте:
    http://127.0.0.1:8787
"""

import http.server
import json
import os
import re
import socketserver
import urllib.error
import urllib.parse
import urllib.request

HOST = "127.0.0.1"
PORT = 8787
UPSTREAM_CHAT = "https://integrate.api.nvidia.com/v1/chat/completions"
GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models"
UPSTREAM_AGNES_IMAGE = "https://apihub.agnes-ai.com/v1/images/generations"
UPSTREAM_TINYSEARCH = "https://api.search.tinyfish.ai"
UPSTREAM_TINYFETCH = "https://api.fetch.tinyfish.ai"

IMAGE_RATIOS = {"1:1", "3:4", "4:3", "16:9", "9:16", "2:3", "3:2", "21:9"}
GOOGLE_FALLBACKS = {
    "gemini-3.5-flash-lite": ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.1-flash-lite-preview"],
    "gemini-3.1-flash-lite": ["gemini-3.1-flash-lite", "gemini-3.1-flash-lite-preview"],
    "gemma-4-31b-it": ["gemma-4-31b-it"],
}


def load_env_key(*var_names: str) -> str:
    for var_name in var_names:
        key = os.environ.get(var_name, "").strip()
        if key:
            return key
    for env_file in (".env.local", ".env"):
        if os.path.exists(env_file):
            with open(env_file, "r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    for var_name in var_names:
                        if line.startswith(f"{var_name}="):
                            val = line.split("=", 1)[1].strip().strip('"').strip("'")
                            if val:
                                return val
    return ""


def parse_data_uri(uri: str):
    m = re.match(r"^data:(image/[a-z0-9.+-]+);base64,(.+)$", uri, re.I)
    return (m.group(1), m.group(2)) if m else None


class AlorenLocalHandler(http.server.SimpleHTTPRequestHandler):
    def _send_cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")

    def _send_json(self, status: int, data: dict):
        payload = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self._send_cors()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(payload)

    def do_OPTIONS(self):
        self.send_response(204)
        self._send_cors()
        self.end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/status":
            img_ok = bool(load_env_key("AGNES_API_KEY"))
            google_ok = bool(load_env_key("GEMINI_API_KEY", "GOOGLE_AI_STUDIO_API_KEY", "GOOGLE_API_KEY"))
            search_ok = bool(load_env_key("TINYFISH_API_KEY"))
            self._send_json(
                200,
                {
                    "configured": bool(load_env_key("NVIDIA_API_KEY")),
                    "googleConfigured": google_ok,
                    "imageConfigured": img_ok,
                    "searchConfigured": search_ok,
                    "mediaConfigured": img_ok,
                    "provider": "aloren-cloud",
                },
            )
            return
        super().do_GET()

    def _handle_search(self, raw_body: bytes):
        key = load_env_key("TINYFISH_API_KEY")
        if not key:
            self._send_json(503, {"error": "TINYFISH_API_KEY не задан в окружении или .env.local"})
            return
        try:
            body = json.loads(raw_body.decode("utf-8"))
        except Exception:
            self._send_json(400, {"error": "Invalid JSON body"})
            return

        query = str(body.get("query") or "").strip()[:400]
        direct_urls = [u.strip() for u in (body.get("urls") or []) if isinstance(u, str) and u.strip().startswith(("http://", "https://"))][:3]
        sources = []
        blocks = []

        def tiny_fetch(urls):
            if not urls:
                return []
            req = urllib.request.Request(
                UPSTREAM_TINYFETCH,
                data=json.dumps({"urls": urls[:3], "format": "markdown", "links": False, "image_links": False, "per_url_timeout_ms": 12000}).encode("utf-8"),
                headers={"Content-Type": "application/json", "X-API-Key": key},
                method="POST",
            )
            try:
                with urllib.request.urlopen(req, timeout=18) as resp:
                    return (json.loads(resp.read().decode("utf-8")).get("results") or [])
            except Exception:
                return []

        if direct_urls:
            for r in tiny_fetch(direct_urls):
                u = r.get("final_url") or r.get("url") or ""
                txt = str(r.get("text") or "").strip()[:4200]
                if not u and not txt:
                    continue
                src = {"title": r.get("title") or u, "url": u, "site_name": urllib.parse.urlparse(u).netloc.replace("www.", ""), "snippet": r.get("description") or txt[:260], "date": r.get("published_date") or ""}
                sources.append(src)
                blocks.append(f"[Источник {len(sources)}] {src['title']}\nURL: {src['url']}\nСодержимое страницы:\n{txt or src['snippet']}")

        if query:
            req = urllib.request.Request(
                f"{UPSTREAM_TINYSEARCH}?{urllib.parse.urlencode({'query': query})}",
                headers={"X-API-Key": key},
                method="GET",
            )
            try:
                with urllib.request.urlopen(req, timeout=20) as resp:
                    raw_results = (json.loads(resp.read().decode("utf-8")).get("results") or [])[:6]
                    for item in raw_results:
                        u = str(item.get("url") or "").strip()
                        if not u:
                            continue
                        src = {
                            "title": item.get("title") or u,
                            "url": u,
                            "site_name": item.get("site_name") or urllib.parse.urlparse(u).netloc.replace("www.", ""),
                            "snippet": item.get("snippet") or "",
                            "date": item.get("date") or "",
                        }
                        sources.append(src)
                        blocks.append(f"[Источник {len(sources)}] {src['title']}\nURL: {src['url']}\nСниппет: {src['snippet']}")
            except urllib.error.HTTPError as e:
                self._send_json(e.code, {"error": f"Ошибка веб-поиска ({e.code})."})
                return
            except Exception:
                if not sources:
                    self._send_json(502, {"error": "Не удалось связаться с сервисом веб-поиска."})
                    return

        self._send_json(200, {"query": query, "sources": sources, "contextText": "\n\n---\n\n".join(blocks)})

    def _handle_image(self, raw_body: bytes):
        key = load_env_key("AGNES_API_KEY")
        if not key:
            self._send_json(503, {"error": "Генерация изображений не настроена на сервере."})
            return
        try:
            body = json.loads(raw_body.decode("utf-8"))
        except Exception:
            self._send_json(400, {"error": "Invalid JSON body"})
            return

        prompt = str(body.get("prompt") or "").strip()
        if not prompt:
            self._send_json(400, {"error": "prompt is required"})
            return

        images = [x.strip() for x in (body.get("images") or []) if isinstance(x, str) and x.strip()][:8]
        extra_body = {"response_format": "url"}
        if images:
            extra_body["image"] = images
        payload = {"model": "agnes-image-2.5-flash", "prompt": prompt, "size": "4K", "extra_body": extra_body}
        ratio = str(body.get("ratio") or "").strip()
        if ratio in IMAGE_RATIOS:
            payload["ratio"] = ratio

        req = urllib.request.Request(
            UPSTREAM_AGNES_IMAGE,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json", "Authorization": f"Bearer {key}"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=300) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                item = (data.get("data") or [{}])[0]
                img_url = item.get("url") or (f"data:image/png;base64,{item['b64_json']}" if item.get("b64_json") else "")
                result = {"url": img_url, "revised_prompt": item.get("revised_prompt"), "size": "4K", "ratio": payload.get("ratio", "auto")}
                if body.get("stream") is True:
                    self.send_response(200)
                    self._send_cors()
                    self.send_header("Content-Type", "text/event-stream; charset=utf-8")
                    self.end_headers()
                    self.wfile.write(f"data: {json.dumps({'type': 'result', **result}, ensure_ascii=False)}\n\n".encode("utf-8"))
                else:
                    self._send_json(200, result)
        except urllib.error.HTTPError as e:
            msg = "Превышен лимит запросов генерации изображений." if e.code == 429 else f"Ошибка генерации изображения ({e.code})."
            self._send_json(e.code, {"error": msg})
        except Exception:
            self._send_json(502, {"error": "Не удалось связаться с сервером генерации изображений."})

    def _handle_google_chat(self, body: dict):
        key = load_env_key("GEMINI_API_KEY", "GOOGLE_AI_STUDIO_API_KEY", "GOOGLE_API_KEY")
        if not key:
            self._send_json(503, {"error": "GEMINI_API_KEY не задан в окружении или .env.local"})
            return
        model = body.get("model", "gemini-3.5-flash-lite")
        sys_parts = []
        contents = []
        for m in body.get("messages") or []:
            if m.get("role") == "system":
                if m.get("content"):
                    sys_parts.append(m["content"])
                continue
            parts = []
            if m.get("content"):
                parts.append({"text": m["content"]})
            for img in m.get("images") or []:
                parsed = parse_data_uri(img)
                if parsed:
                    parts.append({"inlineData": {"mimeType": parsed[0], "data": parsed[1]}})
            if parts:
                contents.append({"role": "model" if m.get("role") == "assistant" else "user", "parts": parts})
        payload = {"contents": contents, "generationConfig": {"temperature": body.get("temperature", 0.7), "maxOutputTokens": body.get("max_tokens", 4096)}}
        if sys_parts:
            payload["systemInstruction"] = {"parts": [{"text": "\n\n".join(sys_parts)}]}

        last_err = (502, "Google API error")
        for cand in GOOGLE_FALLBACKS.get(model, [model]):
            url = f"{GEMINI_API_BASE}/{cand}:streamGenerateContent?alt=sse"
            req = urllib.request.Request(url, data=json.dumps(payload).encode("utf-8"), headers={"Content-Type": "application/json", "x-goog-api-key": key}, method="POST")
            try:
                with urllib.request.urlopen(req, timeout=180) as resp:
                    self.send_response(200)
                    self._send_cors()
                    self.send_header("Content-Type", "text/event-stream; charset=utf-8")
                    self.send_header("X-Aloren-Model", cand)
                    self.end_headers()
                    for raw_line in resp:
                        line = raw_line.decode("utf-8", errors="replace").strip()
                        if not line.startswith("data:"):
                            continue
                        try:
                            j = json.loads(line[5:].strip())
                            for p in (j.get("candidates") or [{}])[0].get("content", {}).get("parts") or []:
                                if not p.get("text"):
                                    continue
                                delta = {"reasoning_content": p["text"]} if p.get("thought") else {"content": p["text"]}
                                self.wfile.write(f"data: {json.dumps({'choices': [{'delta': delta}]}, ensure_ascii=False)}\n\n".encode("utf-8"))
                                self.wfile.flush()
                        except Exception:
                            pass
                    self.wfile.write(b"data: [DONE]\n\n")
                    self.wfile.flush()
                    return
            except urllib.error.HTTPError as e:
                last_err = (e.code, e.read().decode("utf-8", errors="replace")[:300])
            except Exception as e:
                last_err = (502, str(e))
        self._send_json(last_err[0], {"error": f"Google AI Studio error ({last_err[0]})", "details": last_err[1]})

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        length = int(self.headers.get("Content-Length", "0"))
        body_bytes = self.rfile.read(length) if length > 0 else b""

        if parsed.path == "/api/search":
            self._handle_search(body_bytes)
            return
        if parsed.path == "/api/image":
            self._handle_image(body_bytes)
            return
        if parsed.path not in ("/api/chat", "/v1/chat/completions"):
            self.send_error(404, "Unknown endpoint")
            return

        try:
            body_json = json.loads(body_bytes.decode("utf-8"))
        except Exception:
            self._send_json(400, {"error": "Invalid JSON body"})
            return

        if body_json.get("model") in GOOGLE_FALLBACKS:
            self._handle_google_chat(body_json)
            return

        auth = self.headers.get("Authorization")
        if not auth:
            key = load_env_key("NVIDIA_API_KEY")
            if not key:
                self._send_json(503, {"error": "NVIDIA_API_KEY не задан в окружении или .env.local"})
                return
            auth = f"Bearer {key}"

        req = urllib.request.Request(
            UPSTREAM_CHAT,
            data=body_bytes,
            headers={"Content-Type": "application/json", "Accept": "text/event-stream, application/json", "Authorization": auth},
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
            self.send_response(e.code)
            self._send_cors()
            self.send_header("Content-Type", e.headers.get("Content-Type", "application/json"))
            self.end_headers()
            self.wfile.write(e.read())
        except Exception as e:
            self._send_json(502, {"error": str(e)})


class ThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True


if __name__ == "__main__":
    print(f"Aloren запущен: http://{HOST}:{PORT}")
    with ThreadingHTTPServer((HOST, PORT), AlorenLocalHandler) as httpd:
        httpd.serve_forever()
