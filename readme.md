## Deteksi Mata (Drowsiness Detector)

Aplikasi web untuk memantau kondisi mata (terbuka/tertutup) sebagai indikasi kantuk. Proyek ini menampilkan video kamera secara langsung, menghitung metrik sederhana simulasi EAR (Eye Aspect Ratio), dan memicu alarm ketika mata tertutup melebihi durasi batas. Sudah dilengkapi pilihan kamera (built-in/eksternal), pengaturan sensitivitas, durasi mata tertutup, dan pilihan suara alarm termasuk audio kustom.

### Fitur Utama
- **Pemilihan Kamera**: Ganti sumber kamera (laptop/webcam lain) secara langsung tanpa reload.
- **Kontrol Deteksi**: Mulai/berhenti deteksi dengan tombol.
- **Pengaturan Sensitivitas**: Atur ambang deteksi via slider sensitivitas (Low/Medium/High).
- **Durasi Mata Tertutup**: Atur waktu minimal mata tertutup sebelum alarm berbunyi.
- **Pilihan Alarm**: Beep, Sirine, Bell, Horn, atau unggah audio kustom (MP3/WAV/OGG).
- **Log Aktivitas & Statistik**: Menampilkan status saat ini, jumlah deteksi kantuk, waktu monitoring, dan nilai EAR.
- **Performa Lebih Stabil**: Menggunakan smoothing dan hysteresis untuk mengurangi flicker status.

> Catatan: Saat ini deteksi EAR pada `script.js` adalah simulasi untuk keperluan demo UI/UX. Integrasi model deteksi sebenarnya (mis. MediaPipe Face Mesh/Eye) dapat ditambahkan pada fungsi deteksi.

---

## Persyaratan
- Peramban modern (Chrome/Edge/Firefox) yang mendukung `MediaDevices.getUserMedia`.
- Perangkat dengan kamera internal atau webcam eksternal.
- Izin akses kamera di peramban.
- Disarankan membuka via `localhost`/server lokal atau langsung file jika peramban mengizinkan akses kamera dari file.

## Struktur Proyek
- `index.html`: Halaman utama UI.
- `style.css`: Gaya tampilan.
- `script.js`: Logika aplikasi, kontrol kamera, simulasi deteksi, dan alarm.
- `alarm/`: Folder aset audio (opsional, bila ingin menambahkan file audio).

## Cara Menjalankan
1. Buka file `index.html` di peramban.
2. Saat diminta, izinkan akses kamera.
3. Klik tombol “Mulai Deteksi”.
4. (Opsional) Pilih kamera dari menu “Pilih Kamera” untuk beralih ke webcam lain.
5. Atur “Durasi Mata Tertutup” dan “Sensitivitas” sesuai preferensi.
6. Pilih jenis Alarm dan gunakan tombol “Test Alarm” untuk uji bunyi.
7. Tutup mata ±1.5–2 detik untuk memicu deteksi kantuk (demo EAR akan memicu sesuai pengaturan).
8. Klik “Berhenti” untuk menghentikan deteksi.

## Opsi Lanjutan
- **Muat Ulang Daftar Kamera**: Klik tombol ini setelah memasang/melepas webcam baru agar muncul di daftar.
- **Audio Kustom**: Pilih jenis alarm “Audio Custom”, lalu klik area unggah untuk memilih file audio; atau drag & drop file ke area tersebut.
- **Mirror Video**: Tampilan kamera depan dimirror untuk kenyamanan. Jika ingin menonaktifkan, hapus penambahan kelas `mirrored` pada elemen `#videoElement` di `script.js`.

## Troubleshooting
- Kamera tidak muncul di daftar: Pastikan sudah mengizinkan kamera lalu klik “Muat Ulang Daftar Kamera”. Coba cabut/pasang ulang webcam.
- Video hitam/tidak tampil: Pastikan izin kamera aktif di pengaturan situs/peramban. Tutup aplikasi lain yang memakai kamera.
- Audio tidak berbunyi: Sebagian peramban membatasi autoplay. Tekan tombol interaksi (mis. “Test Alarm” atau “Mulai Deteksi”) terlebih dahulu.
- Deteksi terlalu sensitif/tidak sensitif: Sesuaikan slider Sensitivitas dan Durasi Mata Tertutup hingga sesuai kebutuhan.

## Pengembangan Lebih Lanjut
- Ganti fungsi simulasi di `simulateEyeDetection()` dengan pipeline deteksi sebenarnya (mis. MediaPipe/TFJS) untuk perhitungan EAR dari landmark mata.
- Tambahkan penyimpanan pengaturan (localStorage) agar preferensi tetap tersimpan.
- Rekam riwayat deteksi dan ekspor laporan.

## Lisensi
Proyek ini bebas digunakan untuk pembelajaran dan pengembangan lebih lanjut. Sertakan atribusi ke pembuat proyek jika didistribusikan ulang.
