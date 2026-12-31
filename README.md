# 💖 Website Ucapan Tahun Baru 3D

Website ucapan tahun baru buat orang tersayang. Isinya: pulau 3D melayang, dua beruang lucu yang muncul dari kotak hadiah, kembang api (ada yang bentuk hati), lampion harapan, galeri foto & video kenangan, kartu kekesalan yang bisa dibalik, dan surat cinta dengan efek mesin ketik.

## ▶️ Cara Menjalankan

1. Pastikan Python sudah terpasang (`python --version`).
2. Buka terminal di folder ini, lalu jalankan:
   ```
   python server.py
   ```
3. Browser akan terbuka otomatis. Kalau mau dibuka di HP (harus satu WiFi), pakai alamat 📱 yang muncul di terminal.

> Jangan buka `index.html` dengan dobel-klik. Website ini harus dijalankan lewat `server.py`.

## ✏️ Cara Mengisi

| Yang mau diubah | Caranya |
|---|---|
| Nama, ucapan terima kasih, kekesalan, harapan, surat | Edit file `config.json` |
| Foto & video kenangan | Taruh di folder `kenangan/` |
| Lagu latar | Taruh 1 file mp3 di folder `musik/` |

**Nama file kenangan** → tanggal & judul muncul otomatis:
```
kenangan/2026-02-14_Valentine pertama kita.jpg
kenangan/2026-08-17_Nonton kembang api.mp4
```
Mau ada cerita panjang? Buat `kenangan/keterangan.txt`:
```
2026-02-14_Valentine pertama kita.jpg | Hari itu kamu telat sejam, tapi worth it.
```
Setelah menambah file, cukup **refresh browser**.

## 🐍 Peran Python
Animasi 3D yang tampil di browser memakai JavaScript (Three.js), karena browser memang tidak bisa menjalankan Python. Python (`server.py`) yang mengurus semua bagian di belakangnya:
- memindai folder `kenangan/` & `musik/` secara otomatis,
- membaca tanggal & judul dari nama file, lalu mengurutkan kenangan berdasarkan tanggal,
- menjalankan web server dengan dukungan streaming video (bisa maju-mundur),
- `python server.py --build` → bikin `data/memories.json`, jadi folder ini bisa langsung di-upload ke hosting statis seperti Netlify, Vercel, atau GitHub Pages.

## ✨ Fitur
- 🎁 Kotak hadiah 3D yang bisa diklik → dua beruang muncul dengan efek elastis, confetti & hati
- 🐻 Klik beruangnya → mereka loncat & ngomong
- ⏳ Hitung mundur ke tahun baru (10 detik terakhir angkanya muncul besar, dan tepat tengah malam ada pertunjukan kembang api)
- 🎆 Kembang api 3D, termasuk yang berbentuk hati
- 🏮 Lampion harapan yang terbang ke langit
- 📸 Galeri polaroid + lightbox (foto & video, bisa pakai panah keyboard)
- 😤 Kartu kekesalan yang bisa dibalik → di baliknya ada "tapi…"
- 💌 Amplop yang bisa dibuka → surat dengan efek mesin ketik
- 🎵 Musik latar (volume otomatis turun saat video diputar)
