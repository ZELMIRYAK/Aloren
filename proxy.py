#!/usr/bin/env python3
"""
Aloren — Локальный сервер для проверки сайта в точности как на Vercel.
Эмулирует /api/status, /api/chat, /api/image и /api/video,
читая NVIDIA_API_KEY и AGNES_API_KEY из окружения или .env.local / .env.

Запуск:
    NVIDIA_API_KEY="nvapi-..." AGNES_API_KEY="..." python3 proxy.py
После запуска откройте:
    http://127.0.0.1:8787
"""

import http.server
import json
import os
import socketserver
import urllib.error
import urllib.parse
import urllib.request

HOST = "127.0.0.1"
PORT = 8787
UPSTREAM_CHAT = "https://integrate.api.nvidia.com/v1/chat/completions"
UPSTREAM_AGNES_IMAGE = "https://apihub.agnes-ai.com/v1/images/generations"
UPSTREAM_AGNES_VIDEO_CREATE = "https://apihub.agnes-ai.com/v1/videos"
UPSTREAM_AGNES_VIDEO_POLL = "https://apihub.agnes-ai.com/agnesapi"

IMAGE_RATIOS = {"1:1", "3:4", "4:3", "16:9", "9:16", "2:3", "3:2", "21:9"}
VIDEO_RATIOS = {"21:9", "16:9", "4:3", "1:1", "3:4", "9:16"}


def load_env_key(var_name: str) -> str:
    key = os.environ.get(var_name, "").strip()
    if key:
        return key
    for env_file in (".env.local", ".env"):
        if os.path.exists(env_file):
            with open(env_file, "r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if line.startswith(f"{var_name}="):
                        return line.split("=", 1)[1].strip().strip('"').strip("'")
    return ""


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
            self._send_json(
                200,
                {
                    "configured": bool(load_env_key("NVIDIA_API_KEY")),
                    "agnesConfigured": bool(load_env_key("AGNES_API_KEY")),
                    "provider": "nvidia-nim",
                    "mediaProvider": "agnes-ai",
                },
            )
            return

        if parsed.path == "/api/video":
            key = load_env_key("AGNES_API_KEY")
            if not key:
                self._send_json(503, {"error": "AGNES_API_KEY не задан в окружении или .env.local"})
                return
            qs = urllib.parse.parse_qs(parsed.query)
            video_id = (qs.get("video_id") or [""])[0].strip()
            if not video_id:
                self._send_json(400, {"error": "video_id query parameter is required"})
                return
            poll_url = (
                f"{UPSTREAM_AGNES_VIDEO_POLL}?video_id={urllib.parse.quote(video_id)}"
                f"&model_name=agnes-video-2.5-flash"
            )
            req = urllib.request.Request(
                poll_url,
                headers={"Authorization": f"Bearer {key}"},
                method="GET",
            )
            try:
                with urllib.request.urlopen(req, timeout=60) as resp:
                    raw = json.loads(resp.read().decode("utf-8"))
                    self._send_json(
                        200,
                        {
                            "video_id": raw.get("video_id") or raw.get("id") or video_id,
                            "status": raw.get("status") or "queued",
                            "progress": raw.get("progress", 0),
                            "url": raw.get("url"),
                            "error": raw.get("error"),
                            "seconds": raw.get("seconds"),
                            "size": raw.get("size") or "720P",
                            "created_at": raw.get("created_at"),
                            "completed_at": raw.get("completed_at"),
                        },
                    )
            except urllib.error.HTTPError as e:
                err_body = e.read().decode("utf-8", errors="replace")
                self._send_json(e.code, {"error": f"Agnes Video poll error ({e.code})", "details": err_body[:300]})
            except Exception as e:
                self._send_json(502, {"error": str(e)})
            return

        super().do_GET()

    def _handle_image(self, raw_body: bytes):
        key = load_env_key("AGNES_API_KEY")
        if not key:
            self._send_json(503, {"error": "AGNES_API_KEY не задан в окружении или .env.local"})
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

        images = [
            x.strip()
            for x in (body.get("images") or [])
            if isinstance(x, str) and x.strip()
        ][:8]
        extra_body = {"response_format": "url"}
        if images:
            extra_body["image"] = images

        payload = {
            "model": "agnes-image-2.5-flash",
            "prompt": prompt,
            "size": "4K",
            "extra_body": extra_body,
        }
        ratio = str(body.get("ratio") or "").strip()
        if ratio in IMAGE_RATIOS:
            payload["ratio"] = ratio

        req = urllib.request.Request(
            UPSTREAM_AGNES_IMAGE,
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {key}",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=300) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                item = (data.get("data") or [{}])[0]
                img_url = item.get("url") or (
                    f"data:image/png;base64,{item['b64_json']}" if item.get("b64_json") else ""
                )
                result = {
                    "url": img_url,
                    "revised_prompt": item.get("revised_prompt"),
                    "model": "agnes-image-2.5-flash",
                    "size": "4K",
                    "ratio": payload.get("ratio", "auto"),
                    "created": data.get("created"),
                }
                if body.get("stream") is True:
                    self.send_response(200)
                    self._send_cors()
                    self.send_header("Content-Type", "text/event-stream; charset=utf-8")
                    self.send_header("Cache-Control", "no-cache")
                    self.end_headers()
                    line = f"data: {json.dumps({'type': 'result', **result}, ensure_ascii=False)}\n\n".encode("utf-8")
                    self.wfile.write(line)
                    self.wfile.flush()
                else:
                    self._send_json(200, result)
        except urllib.error.HTTPError as e:
            err_body = e.read().decode("utf-8", errors="replace")
            if body.get("stream") is True:
                self.send_response(200)
                self._send_cors()
                self.send_header("Content-Type", "text/event-stream; charset=utf-8")
                self.end_headers()
                err_evt = {"type": "error", "status": e.code, "error": f"Agnes Image API error ({e.code})", "details": err_body[:300]}
                self.wfile.write(f"data: {json.dumps(err_evt, ensure_ascii=False)}\n\n".encode("utf-8"))
            else:
                self._send_json(e.code, {"error": f"Agnes Image API error ({e.code})", "details": err_body[:300]})
        except Exception as e:
            self._send_json(502, {"error": str(e)})

    def _handle_video_create(self, raw_body: bytes):
        key = load_env_key("AGNES_API_KEY")
        if not key:
            self._send_json(503, {"error": "AGNES_API_KEY не задан в окружении или .env.local"})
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

        images = [x.strip() for x in (body.get("images") or []) if isinstance(x, str) and x.strip()]
        audios = [x.strip() for x in (body.get("audios") or []) if isinstance(x, str) and x.strip()]
        if len(images) > 5:
            self._send_json(400, {"error": "Максимум 5 референс-изображений для Agnes Video 2.5 Flash"})
            return
        if len(audios) > 3:
            self._send_json(400, {"error": "Максимум 3 референс-аудио для Agnes Video 2.5 Flash"})
            return

        try:
            sec = int(body.get("seconds", 5))
        except Exception:
            sec = 5
        sec = max(4, min(12, sec))

        mode = "reference" if (images or audios) else "text"
        payload = {
            "model": "agnes-video-2.5-flash",
            "prompt": prompt,
            "mode": mode,
            "seconds": str(sec),
            "size": "720P",
        }
        ratio = str(body.get("aspect_ratio") or "").strip()
        if ratio in VIDEO_RATIOS:
            payload["aspect_ratio"] = ratio
        if mode == "reference":
            if images:
                payload["images"] = images
            if audios:
                payload["audios"] = audios

        req = urllib.request.Request(
            UPSTREAM_AGNES_VIDEO_CREATE,
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {key}",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=120) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                video_id = data.get("video_id") or data.get("id") or data.get("task_id")
                self._send_json(
                    200,
                    {
                        "video_id": video_id,
                        "task_id": data.get("task_id") or data.get("id") or video_id,
                        "status": data.get("status") or "queued",
                        "progress": data.get("progress", 0),
                        "seconds": str(sec),
                        "size": "720P",
                        "aspect_ratio": payload.get("aspect_ratio", "16:9"),
                        "mode": mode,
                        "model": "agnes-video-2.5-flash",
                    },
                )
        except urllib.error.HTTPError as e:
            err_body = e.read().decode("utf-8", errors="replace")
            self._send_json(e.code, {"error": f"Agnes Video API error ({e.code})", "details": err_body[:300]})
        except Exception as e:
            self._send_json(502, {"error": str(e)})

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        length = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(length) if length > 0 else b""

        if parsed.path == "/api/image":
            self._handle_image(body)
            return

        if parsed.path == "/api/video":
            self._handle_video_create(body)
            return

        if parsed.path not in ("/api/chat", "/v1/chat/completions"):
            self.send_error(404, "Unknown endpoint")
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
            self._send_json(502, {"error": str(e)})


class ThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True


if __name__ == "__main__":
    has_nv = "OK" if load_env_key("NVIDIA_API_KEY") else "НЕ ЗАДАН (демо-режим)"
    has_ag = "OK" if load_env_key("AGNES_API_KEY") else "НЕ ЗАДАН (демо-режим)"
    print(f"Aloren запущен: http://{HOST}:{PORT} | NVIDIA_API_KEY: {has_nv} | AGNES_API_KEY: {has_ag}")
    with ThreadingHTTPServer((HOST, PORT), AlorenLocalHandler) as httpd:
        httpd.serve_forever()
