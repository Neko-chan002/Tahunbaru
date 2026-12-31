#!/usr/bin/env python3
"""
Server kecil untuk website ucapan tahun baru 💖

Cara pakai:
    python server.py            -> jalankan website (otomatis buka browser)
    python server.py --port 9000
    python server.py --build    -> cuma bikin data/memories.json (buat upload ke hosting)

Yang dilakukan Python di sini:
  1. Memindai folder `kenangan/` (foto & video) dan `musik/` secara otomatis.
  2. Membaca tanggal + judul dari nama file, contoh:
         2026-02-14_Valentine pertama kita.jpg
         2026-08-17 Nonton kembang api.mp4
     -> tanggal "14 Februari 2026", judul "Valentine pertama kita"
  3. Membaca cerita tambahan dari `kenangan/keterangan.txt` (opsional):
         2026-02-14_Valentine pertama kita.jpg | Hari itu kamu telat 1 jam, tapi worth it.
  4. Menyajikan website + mendukung streaming video (HTTP Range) supaya video bisa di-seek.
"""
from __future__ import annotations

import argparse
import json
import mimetypes
import re
import socket
import sys
import threading
import webbrowser
from datetime import date, datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote, urlparse

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

ROOT = Path(__file__).resolve().parent
KENANGAN = ROOT / "kenangan"
MUSIK = ROOT / "musik"
DATA = ROOT / "data"

EXT_FOTO = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".avif", ".bmp"}
EXT_VIDEO = {".mp4", ".webm", ".m4v", ".mov", ".ogv"}
EXT_AUDIO = {".mp3", ".m4a", ".ogg", ".wav", ".aac"}
BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli",
         "Agustus", "September", "Oktober", "November", "Desember"]
POLA_TANGGAL = re.compile(r"^(\d{4})[-_.](\d{1,2})[-_.](\d{1,2})(?:[\s_\-]+(.*))?$")

# Windows kadang salah memetakan .js -> text/plain (bikin module script gagal)
for ext, mime in {".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json",
                  ".webp": "image/webp", ".avif": "image/avif", ".mp4": "video/mp4",
                  ".webm": "video/webm", ".m4v": "video/mp4", ".mov": "video/mp4",
                  ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".svg": "image/svg+xml"}.items():
    mimetypes.add_type(mime, ext)


def baca_keterangan() -> dict[str, str]:
    """Baca kenangan/keterangan.txt -> {nama_file: cerita}."""
    hasil: dict[str, str] = {}
    f = KENANGAN / "keterangan.txt"
    if not f.exists():
        return hasil
    for baris in f.read_text(encoding="utf-8", errors="replace").splitlines():
        baris = baris.strip()
        if not baris or baris.startswith("#") or "|" not in baris:
            continue
        nama, cerita = baris.split("|", 1)
        hasil[nama.strip().lower()] = cerita.strip()
    return hasil


def urai_nama(stem: str) -> tuple[str, str, str]:
    """'2026-02-14_Valentine' -> (iso, '14 Februari 2026', 'Valentine')."""
    m = POLA_TANGGAL.match(stem)
    if m:
        y, mo, d, sisa = m.groups()
        try:
            tgl = date(int(y), int(mo), int(d))
            judul = (sisa or "").replace("_", " ").strip()
            return tgl.isoformat(), f"{tgl.day} {BULAN[tgl.month - 1]} {tgl.year}", judul
        except ValueError:
            pass
    return "", "", stem.replace("_", " ").strip()


def bangun_data() -> dict:
    KENANGAN.mkdir(exist_ok=True)
    MUSIK.mkdir(exist_ok=True)
    cerita = baca_keterangan()
    daftar = []
    for f in KENANGAN.iterdir():
        ext = f.suffix.lower()
        if not f.is_file() or ext not in EXT_FOTO | EXT_VIDEO:
            continue
        iso, tanggal, judul = urai_nama(f.stem)
        daftar.append({
            "src": "kenangan/" + quote(f.name),
            "tipe": "video" if ext in EXT_VIDEO else "foto",
            "judul": judul,
            "tanggal": tanggal,
            "iso": iso,
            "cerita": cerita.get(f.name.lower(), ""),
        })
    # urutkan berdasarkan tanggal (yang tidak bertanggal di belakang), lalu nama
    daftar.sort(key=lambda x: (x["iso"] == "", x["iso"], x["src"].lower()))

    musik = None
    lagu = sorted(f for f in MUSIK.iterdir() if f.is_file() and f.suffix.lower() in EXT_AUDIO)
    if lagu:
        musik = "musik/" + quote(lagu[0].name)

    return {
        "kenangan": daftar,
        "musik": musik,
        "jumlahFoto": sum(1 for d in daftar if d["tipe"] == "foto"),
        "jumlahVideo": sum(1 for d in daftar if d["tipe"] == "video"),
        "dibuat": datetime.now().isoformat(timespec="seconds"),
    }


def tulis_data() -> dict:
    data = bangun_data()
    DATA.mkdir(exist_ok=True)
    (DATA / "memories.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    return data


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, fmt, *args):  # biar terminal tetap bersih
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/data/memories.json":
            # selalu dipindai ulang -> tinggal taruh foto baru lalu refresh browser
            body = json.dumps(tulis_data(), ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if self.headers.get("Range"):
            return self.kirim_range()
        try:
            super().do_GET()
        except (ConnectionResetError, BrokenPipeError, ConnectionAbortedError):
            pass

    def kirim_range(self):
        fpath = Path(self.translate_path(self.path))
        m = re.match(r"bytes=(\d*)-(\d*)", self.headers.get("Range", ""))
        if not fpath.is_file() or not m:
            return super().do_GET()
        size = fpath.stat().st_size
        s, e = m.groups()
        if s == "":
            start, end = max(0, size - int(e or 0)), size - 1
        else:
            start, end = int(s), (int(e) if e else size - 1)
        end = min(end, size - 1)
        if start > end or start >= size:
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{size}")
            self.end_headers()
            return
        length = end - start + 1
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(str(fpath)))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.send_header("Content-Length", str(length))
        self.end_headers()
        try:
            with open(fpath, "rb") as f:
                f.seek(start)
                sisa = length
                while sisa > 0:
                    chunk = f.read(min(256 * 1024, sisa))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    sisa -= len(chunk)
        except (ConnectionResetError, BrokenPipeError, ConnectionAbortedError):
            pass


def cari_port(mulai: int) -> int:
    for port in range(mulai, mulai + 50):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("", port))
                return port
            except OSError:
                continue
    raise SystemExit("Tidak ada port kosong 😢")


def ip_lokal() -> str | None:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            return s.getsockname()[0]
    except OSError:
        return None


def main():
    ap = argparse.ArgumentParser(description="Website ucapan tahun baru 💖")
    ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--build", action="store_true", help="hanya buat data/memories.json")
    ap.add_argument("--no-browser", action="store_true")
    args = ap.parse_args()

    data = tulis_data()
    print("\n  💖  Website Ucapan Tahun Baru  💖")
    print(f"  📸 {data['jumlahFoto']} foto  •  🎬 {data['jumlahVideo']} video  •  "
          f"🎵 {'ada musik' if data['musik'] else 'belum ada musik'}")
    if args.build:
        print("  ✅ data/memories.json sudah dibuat. Folder ini siap di-upload ke hosting.\n")
        return

    port = cari_port(args.port)
    server = ThreadingHTTPServer(("", port), Handler)
    url = f"http://localhost:{port}"
    print(f"\n  🌐 Buka di laptop : {url}")
    ip = ip_lokal()
    if ip:
        print(f"  📱 Buka di HP     : http://{ip}:{port}  (harus satu WiFi)")
    print("\n  Taruh foto/video baru di folder 'kenangan', lalu refresh browser.")
    print("  Tekan Ctrl+C untuk berhenti.\n")
    if not args.no_browser:
        threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n  Sampai jumpa! 👋\n")
        server.server_close()


if __name__ == "__main__":
    main()
