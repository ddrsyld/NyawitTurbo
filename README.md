# Kebun Sawit — Game Automasi Perkebunan Sawit 3D

Game pemrograman dan automasi perkebunan kelapa sawit 3D bergaya *cozy* yang terinspirasi dari *The Farmer Was Replaced*. Kamu memprogram drone agronomi menggunakan skrip bergaya Python untuk membajak lahan, menanam, menyiram, dan memanen perkebunan sawit yang berkembang bertahap dari **1x1 petak** hingga maksimal **10x10 (100 petak)**.

---

## Fitur Utama

- **Visual 3D Low-Poly (Three.js)**: Drone agronomi 3D yang bergerak mulus, menukik saat memanen, dan pohon sawit berbuah tandan sawit (TBS) lengkap dengan efek partikel panen dan suara Web Audio prosedural.
- **Progres Level Bertahap (1x1 → 10x10)**: Mulai dari 1 petak alang-alang, lalu perluas kebun menjadi `2x2`, `3x3`, `4x4`, `5x5`, `6x6`, `8x8`, hingga maksimal `10x10`.
- **Interpreter Skrip Bergaya Python**: Mendukung `while`, `for ... in range(...)`, `if/elif/else`, `def`, variabel, list, dictionary, dan *step-by-step debugger* dengan sorotan baris aktif.
- **Rantai Komoditas Sawit**:
  - **Alang-Alang** → `Biomassa`
  - **Kacangan Mucuna** → `Pupuk Hijau`
  - **Sawit Tenera** → `Buah TBS`
  - **Sawit Unggul DxP** → `Minyak CPO`
  - **Turnera & Biogas** → `Energi` (mode Turbo untuk drone)
- **Simpan Otomatis**: Progres kebun, level, inventaris, dan skrip tersimpan otomatis di `localStorage` browser.

---

## Cara Clone & Menjalankan di Komputer (Lokal)

Pastikan sudah menginstal **Node.js** (disarankan versi **18+** atau **20+**) dan **Git**.

1. **Clone repositori**
   ```bash
   git clone <URL_REPO_GITHUB>
   cd <NAMA_FOLDER_PROJECT>
   ```

2. **Install dependensi**
   ```bash
   npm install
   ```

3. **Jalankan server development**
   ```bash
   npm run dev
   ```

4. **Buka di browser**
   Buka alamat yang muncul di terminal, biasanya:
   ```text
   http://localhost:3000
   ```

---

## Script Tersedia

| Perintah | Kegunaan |
| :--- | :--- |
| `npm run dev` | Menjalankan game di mode development (port `3000`) |
| `npm run build` | Membuild proyek ke folder `dist/` untuk produksi |
| `npm run preview` | Menjalankan preview hasil build produksi |
| `npm run lint` | Mengecek tipe TypeScript (`tsc --noEmit`) |

---

## Cara Cepat Online / Preview di Web (Gratis)

Kalau temanmu ingin langsung main lewat browser tanpa install apa-apa:

1. Login ke **[Vercel](https://vercel.com)** atau **[Netlify](https://netlify.com)** menggunakan akun GitHub.
2. Import repositori ini.
3. Gunakan pengaturan build Vite standar:
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Klik **Deploy** untuk mendapatkan link publik yang bisa langsung dibuka di browser.

---

## Perintah Dasar Drone (Di Dalam Game)

```python
while True:
    if can_harvest():
        harvest()
    if get_ground_type() != Grounds.TanahGembur:
        till()
    if get_entity_type() == None:
        plant(Entities.SawitTenera)
    if get_water() < 0.45:
        use_water()
    move(North)
```

Daftar lengkap fungsi drone (`move`, `harvest`, `till`, `plant`, `use_water`, `get_pos_x`, `get_world_size`, `num_items`, `do_a_flip`, dll.) tersedia langsung di tab **Buku Panduan** di dalam game.

---

## Teknologi yang Digunakan

- **React 19** + **TypeScript**
- **Vite** + **Tailwind CSS v4**
- **Three.js** (`OrbitControls`, `RoomEnvironment`)
- **Lucide React**
