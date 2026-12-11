# IP Calc

Kalkulator subnet IPv4 offline untuk **Amazfit Active 2 Round** (466×466, Zepp OS 5 / API_LEVEL 4.2). Dibuat sebagai mini app Zepp OS. Setelah terpasang, tidak butuh HP, server, API key, atau koneksi internet.

![Mockup UI IP Calc](docs/preview.png)

*Mockup 466×466. Di jam asli, teks mengikuti font sistem Zepp OS.*

## Fitur

- Input IP dalam 4 oktet; tap oktet untuk membuka keyboard angka.
- Prefix bisa digeser dengan tombol − / +, atau tap `/24` untuk mengetik langsung.
- Hasil update seketika, tanpa tombol "Hitung".
- IP dan prefix terakhir disimpan di jam.
- Semua hasil penting terlihat dalam satu layar tanpa scroll.

Hasil yang ditampilkan mengikuti [ipcalc](https://jodies.de/ipcalc):

| Field | Contoh |
| --- | --- |
| Network | `192.168.1.0/24` |
| Class / scope | `Class C · Private Internet` |
| Host range | `192.168.1.1 – 192.168.1.254` |
| Netmask | `255.255.255.0` |
| Wildcard | `0.0.0.255` |
| Broadcast | `192.168.1.255` |
| Hosts/Net | `254` |

Kasus khusus dihitung dengan benar:

- `/31` → 2 host, kedua alamat dipakai (RFC 3021).
- `/32` → 1 host.
- `/0` → seluruh ruang IPv4.
- Tag `Private Internet`, `Loopback`, `Link-local`, `Multicast`, `Reserved`, `Documentation`.

## Prasyarat

- Amazfit Active 2 Round (target utama; layout 466px diskalakan untuk layar bulat lain).
- HP Android + app Zepp, jam sudah ter-pair.
- Node.js 18+.
- Akun developer Zepp gratis: <https://console.zepp.com>.

## Setup

### 1. Daftarkan appId

1. Buka <https://console.zepp.com>, pilih **Create App**, isi nama (misalnya `IP Calc`).
2. Salin `appId` yang didapat.
3. Ganti `"appId": 0` di `app.json` dengan id tersebut.

`appId: 0` akan gagal saat `zeus build` dengan pesan `appId is invalid`. App yang didaftarkan **tidak perlu** disubmit untuk review kalau hanya dipakai sendiri.

### 2. Install tool dan dependency

```sh
npm install -g @zeppos/zeus-cli
npm install
zeus login
```

### 3. Preview ke jam

```sh
zeus preview
```

Pilih **Amazfit Active 2**, lalu scan QR yang muncul.

Di HP:

1. App Zepp → **Profil** → **Pengaturan** → **About**, tap logo Zepp 7× sampai Developer Mode aktif.
2. **Profil** → **Developer Mode** → **Scan** → scan QR.
3. Buka **IP Calc** di jam.

### 4. Build package

```sh
zeus build
```

Hasil build ada di `dist/` dan tidak ikut di-commit.

## Tes

Logika subnet diuji terpisah dari UI:

```sh
npm test
```

Tes mencakup `/24`, `/25`, `/30`, `/31`, `/32`, `/0`, private/loopback/link-local/multicast, dan input tidak valid.

## Struktur

```
app.json                 konfigurasi mini app, appId, target layar
app.js                   entry App
page/index/index.js      UI satu layar + input keyboard
utils/ip.js              hitungan IPv4 murni (bisa dites di Node)
tests/ip.test.js         vektor uji subnet
assets/default.r/icon.png ikon 256x256
docs/preview.png         mockup UI 466x466
```

## Catatan teknis

- IPv4 dihitung sebagai unsigned 32-bit; tidak butuh BigInt.
- Tidak ada `app-side` atau Settings App. Jam menghitung sendiri, jadi tetap jalan walau HP tidak terhubung.
- Layout didesain untuk lingkaran 466×466 lalu diskalakan ke ukuran layar bulat lain.
- Nilai panjang seperti `255.255.255.255` otomatis mengecil satu-dua piksel agar tidak terpotong.
- `appId` bukan rahasia dan aman ikut di repo. Ganti dengan appId milikmu sebelum build.

## Lisensi

MIT. Lihat [LICENSE](LICENSE).
