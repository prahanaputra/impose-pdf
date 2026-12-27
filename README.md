# Impose PDF

Aplikasi untuk menyusun halaman PDF ke lembar cetak. Semuanya ada dalam satu file HTML yang jalan offline di browser, dan PDF tidak di-upload ke mana pun.

## Cara pakai

1. Download `impose-pdf.html`, lalu buka dengan klik dua kali.
2. Taruh PDF di halaman aplikasi.
3. Atur susunannya, lalu klik **Download PDF**.

Cetak hasilnya dengan skala 100% / Actual size supaya ukurannya tepat.

## Fitur

- **N-up:** halaman 1, 2, 3 dan seterusnya mengisi lembar berurutan.
- **Step & repeat:** satu halaman diulang sampai memenuhi satu lembar.
- Kertas A3 Plus (310 x 475 mm), A3, A4, atau custom, dengan orientasi tall, wide, atau best fit.
- Jarak tepi, serta jarak antar item horizontal dan vertikal.
- Crop mark, frame, rotasi otomatis, skala, posisi, dan batas kolom atau baris.
- Preset yang tersimpan di browser.

## Batasan

- Dirancang untuk cetak satu sisi tanpa bleed, dengan ukuran halaman yang sama dalam satu PDF.
- PDF yang dikunci password harus disimpan ulang dulu tanpa password.
- Komentar dan isian form di PDF tidak ikut ke hasil.

## Mengubah aplikasinya

Ubah file di `src/`, lalu rakit ulang `impose-pdf.html`:

```
npm install
npm run build
```

## Library

[pdf-lib](https://github.com/Hopding/pdf-lib) (MIT) menyusun PDF, dan [PDF.js](https://github.com/mozilla/pdf.js) (Apache 2.0) menampilkan preview. Keduanya sudah tertanam di `impose-pdf.html`.
