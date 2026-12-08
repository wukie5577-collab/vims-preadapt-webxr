#!/usr/bin/env python3
"""
本地实验服务器：提供实验页面，并把 Quest 浏览器上传的数据保存到 ./data/。

用法（电脑上）：
    python server.py            # 默认端口 8000
然后用 USB 连接 Quest 3（已开启开发者模式），在电脑上运行：
    adb reverse tcp:8000 tcp:8000
在 Quest 浏览器打开  http://localhost:8000  （localhost 属于安全上下文，WebXR 可用）
"""
import os
import re
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(ROOT, "data")
os.makedirs(DATA, exist_ok=True)


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_POST(self):
        u = urlparse(self.path)
        if u.path.rstrip("/").endswith("save"):
            name = parse_qs(u.query).get("name", ["upload.txt"])[0]
            name = re.sub(r"[^A-Za-z0-9_.\-]", "_", os.path.basename(name))[:200] or "upload.txt"
            n = int(self.headers.get("Content-Length", 0))
            body = self.rfile.read(n)
            path = os.path.join(DATA, name)
            with open(path, "wb") as f:
                f.write(body)
            print(f"[saved] {path} ({len(body)} bytes)")
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b"ok")
            return
        self.send_response(404)
        self.end_headers()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    print(f"Serving {ROOT} on http://localhost:{port}  (data -> {DATA})")
    ThreadingHTTPServer(("0.0.0.0", port), Handler).serve_forever()
