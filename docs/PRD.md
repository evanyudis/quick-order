# PRD — Quick Order (quick-order.evanyudis.com)

## Context
Pesan lewat web app vendor seperti ESB terasa lambat bagi customer yang sudah tahu mau pesan apa, karena harus browse, pilih, lalu checkout. Drive-thru terasa cepat karena customer cukup ngomong kalimat biasa dan kasir langsung memasukkan item. **Quick Order** adalah konsep PWA mobile-first yang meniru pengalaman drive-thru itu: customer ngomong atau mengetik kalimat conversational, item langsung masuk keranjang selagi dia bicara, lalu bayar (mock).

- **Target**: konsep untuk UMKM, restoran kecil, toko kelontong. **Ini proyek demo**: yang jadi produk adalah video portfolio, bukan app yang dipakai orang. Jadi bar-nya "andal untuk satu iPhone, satu take", bukan "tahan dipakai publik / mudah di-fork". Repo tetap publik, menu tetap satu file, tapi tidak ada upaya khusus untuk forker.
- **Bentuk**: repo open source (MIT), hosting gratis di Vercel, tanpa database.
- **Kegunaan untuk Evan**: masuk ke playground portfolio. Demonya direkam live dari iPhone (Safari), dengan HP kedua sebagai kamera.

---

## Problem Statement
Gua udah tau mau pesan apa: burger keju, kentang large, cola tanpa es. Tapi di app order resto, gua tetap harus scroll menu, buka tiap item, pilih size, tap tambah, ulangi untuk setiap item, baru checkout. Di drive-thru, semua itu selesai dalam satu kalimat. Web ordering sekarang memperlakukan semua customer seperti orang yang baru pertama kali lihat menu.

## Solution
Satu layar dengan **keranjang live** di atas dan **zona input** di bawah, yang isinya tombol mic besar dan text area.

1. Customer tap mic lalu ngomong seperti di drive-thru: *"Dua burger keju, kentangnya large satu, cola dua tapi yang satu tanpa es. Eh burgernya jadi tiga deh. Udah itu aja."*
2. Setiap kali customer jeda bicara, potongan kalimat itu diproses. Item langsung pop masuk keranjang, termasuk koreksi seperti "jadi tiga".
3. Kalau ada yang ambigu, misalnya "burger" saja, item tetap masuk dengan pilihan default dan diberi chip pilihan untuk dikoreksi dengan 1 tap.
4. Kalau komponen paket sudah lengkap, app menawarkan "Jadikan paket, hemat Rp…".
5. Ucapan "udah itu aja" (atau tap Bayar) membuka Ringkasan, lalu pilih metode bayar (demo), lalu layar Sukses dengan nomor antrean.
6. Bisa juga mengetik kalimat yang sama. Dikte bawaan keyboard iOS pun bisa dipakai.
7. Customer yang belum hafal menu bisa membuka sheet "Lihat menu" dan tap item untuk menambah secara manual.

---

## User Stories

### Customer: memesan dengan suara
1. As a customer, I want to tap one large mic button and start speaking immediately, so that ordering feels as fast as a drive-thru.
2. As a customer, I want items to appear in the cart while I am still talking (after each pause), so that I get instant confirmation I was understood.
3. As a customer, I want to say quantities in Indonesian words or digits ("dua", "2", "sepasang"), so that I can speak naturally.
4. As a customer, I want to mix Indonesian and English ("kentang large", "cola less ice"), so that I can talk the way I normally do.
5. As a customer, I want to say sizes (S/M/L, kecil/sedang/besar, "yang gede"), so that I get the right portion.
6. As a customer, I want to add modifiers ("tanpa es", "tanpa bawang", "extra keju"), so that my order matches my preference.
7. As a customer, I want to correct myself mid-sentence ("eh jadi tiga", "colanya batal", "ganti teh aja"), so that I don't have to edit manually.
8. As a customer, I want a sentence cut by a pause ("dua... burger keju") to still be understood as one item, so that natural hesitation doesn't break my order.
9. As a customer, I want the app to stop listening automatically after I've been silent for a while, so that I don't have to tap stop.
10. As a customer, I want to tap stop at any time, so that I stay in control.
11. As a customer, I want to see a live audio-level indicator while recording, so that I know the mic is hearing me.
12. As a customer, I want to see the transcript of what was heard, so that I can tell why an item was added.
13. As a customer, I want to say "udah itu aja" / "itu aja" to finish, so that I can go to checkout hands-free.
14. As a customer, I want to start a second recording to add more items, so that I can remember things later.

### Customer: memesan dengan teks
15. As a customer, I want to type the same conversational sentence into a text area and send it, so that I can order in a noisy or quiet place.
16. As a customer, I want iOS keyboard dictation in the text area to work too, so that I have a voice fallback even if in-app recording fails.

### Customer: keranjang dan koreksi
17. As a customer, I want each cart line to show photo, name, size, modifiers, quantity and price, so that I can verify at a glance.
18. As a customer, I want newly added or changed lines to animate briefly, so that I notice what just changed.
19. As a customer, I want ambiguous items marked "cek lagi" with inline choice chips, so that I can fix them with one tap.
20. As a customer, I want to change quantity or remove a line by tap, so that I can fix mistakes without speaking.
21. As a customer, I want an "Urungkan" (undo) action after each batch of voice changes, so that a wrong interpretation is cheap to reverse.
22. As a customer, I want to see a clear "gak dikenali: …" note for words that matched nothing, so that I know what to repeat.
23. As a customer, I want a running total always visible, so that I know what I'm paying.
24. As a customer, I want a single suggestion to turn matching items into a paket with the savings shown, so that I pay less.
25. As a customer, I want to order a paket directly by name and choose its drink by voice ("paket burger keju, minumnya teh"), so that I don't need extra steps.

### Customer: menu
27. As a first-time customer, I want to open a "Lihat menu" sheet with photos and prices, so that I can learn what's available.
28. As a customer, I want to tap a menu item to add it, so that I can order without speaking or typing.

### Customer: checkout (mock)
29. As a customer, I want a summary screen listing everything and the total before paying, so that I can confirm.
30. As a customer, I want to pick QRIS / E-wallet / Bayar di kasir, so that the flow feels complete.
31. As a customer, I want a success screen with a queue number and ETA, so that I know my order went through.
32. As a viewer of the demo, I want the payment QR clearly labeled "DEMO", so that nobody mistakes it for a real payment.

### Customer: kondisi gagal
33. As a customer, I want a clear prompt if mic permission is denied, with a hint to use typing or keyboard dictation, so that I'm not stuck.
36. As a customer, I want the app installable to my home screen, so that it feels like a native app.


### Evan (pemilik demo)
43. As Evan, I want the voice flow to be reliable on iPhone Safari for a one-take live recording, so that the portfolio video looks real.
44. As Evan, I want the voice endpoint locked behind a passcode only I hold, so that nobody can burn the free quota on recording day.
45. As Evan, I want an eval script that runs scripted utterances against the live pipeline, so that I can check accuracy before recording.

---

## Implementation Decisions

### Arsitektur
- **Static frontend dan 1 serverless function. Tanpa database.** Ini sedikit menyimpang dari "full static", dan itu disengaja: STT yang akurat butuh API key, dan key itu harus disimpan di server.
- **Stack** mengikuti proyek sejenis yang sudah ada (`~/playground/patungan`): Next.js 16 App Router + TypeScript, Tailwind v4, `motion`, Geist, lucide-react, manifest dan service worker yang ditulis manual, serta `node --test`.
- **Hosting**: project Vercel dengan custom domain `quick-order.evanyudis.com`, di-setup lewat CNAME ke Vercel di DNS evanyudis.com. HTTPS wajib karena dipakai untuk akses mic.
- **Env vars**:
  - `GROQ_API_KEY`
  - `DEMO_KEY`: passcode. Route menolak request tanpa `?key=` yang cocok; Evan membuka URL demo dengan key itu di iPhone-nya.

### Pipeline suara: pseudo-streaming per jeda
1. **Recorder + VAD** di client. `getUserMedia` dan Web Audio AnalyserNode mengukur energi (RMS) suara.
   - Hening sekitar 700ms dianggap batas satu **Utterance**.
   - Hening sekitar 3 detik dianggap akhir **Session**. Tap stop juga mengakhiri Session.
2. **Chunking**: PCM di-capture terus-menerus (AudioWorklet) dengan pre-roll buffer ~300ms. Setiap Utterance di-encode jadi WAV 16kHz mono (~32KB/detik, 15 detik ≈ 480KB).
   - Tidak pakai restart MediaRecorder: jeda saat restart di iOS bisa memotong suku kata pertama ("dua" jadi "ua").
   - Tidak pakai timeslice: potongannya tidak bisa di-decode sendiri.
   - Sekaligus menghindari masalah container `audio/mp4` di iOS.
3. **Guard anti-halusinasi Whisper**:
   - Utterance dengan suara aktif < ~0,8 detik, atau yang di bawah energy floor, tidak dikirim.
   - Transcript yang cocok dengan blocklist halusinasi umum ("terima kasih telah menonton", "subtitle by…", dll.) dibuang.
   - Guard ini juga menghemat request.
4. **Antrean + koalesensi**:
   - STT dijalankan per Utterance, berurutan.
   - Interpreter hanya satu yang berjalan (in-flight) pada satu waktu. Transcript yang menumpuk selama Interpreter berjalan digabung ke panggilan berikutnya.
   - Ini menghemat TPM, dan urutan Op tetap terjaga.
5. **STT**: Groq `whisper-large-v3`. Bukan versi turbo, karena yang full lebih akurat untuk multibahasa. Field `prompt` diisi daftar nama menu dan alias untuk mengarahkan ejaan. Bahasa default `id`, bisa diatur di config.
6. **Interpreter**: LLM Groq, pakai key yang sama, dengan output JSON terstruktur (JSON schema). Kandidat modelnya `openai/gpt-oss-20b` (base limit: 30 RPM / 8K TPM). Dukungan JSON schema diverifikasi saat implementasi. Input yang dikirim:
   - transcript
   - Cart saat ini
   - Carryover
   - katalog menu ringkas: id, nama, alias, dan size saja, tanpa deskripsi atau harga
   
   **Budget prompt ≤ ~1.2K token per panggilan**, karena TPM 8K adalah bottleneck utama.
7. **Validasi di server**: semua Op dicek terhadap Menu Config. `itemId`, size, modifier, atau slot paket yang tidak valid dibuang dan dilaporkan sebagai `unrecognized`. Dengan begitu LLM tidak bisa mengarang item.
8. Teks yang diketik juga memakai endpoint yang sama dengan field `text`, tanpa langkah STT. Teks dikirim saat tap Kirim atau Enter, bukan per ketikan.

### Kontrak API: satu endpoint `POST /api/order`
- **Request** (multipart):
  - `audio?` (blob, maks 15 detik / 1MB) atau `text?` (maks 500 karakter)
  - `cart` (JSON)
  - `carryover` (string)
- **Response**:
  - `{ transcript, ops: Op[], carryover, unrecognized: string[] }`
- **Error**: kode sederhana untuk `unauthorized`, `too_large`, dan `provider_error` (termasuk 429 Groq, ditampilkan apa adanya di debug overlay).

### Bentuk data (tipe, inti keputusan)
```ts
MenuConfig = { brand: { name, logo, currency: "IDR" }, sttLanguage, items: MenuItem[], combos: Combo[] }
MenuItem   = { id, name, aliases: string[], category, image,
               price?: number, sizes?: { S?: number; M?: number; L?: number }, defaultSize?,
               modifiers: { id, label, aliases: string[], priceDelta? }[], isCategoryDefault? }
Combo      = { id, name, aliases, price, slots: { category, defaultItemId, allowedItemIds, size? }[] }
CartLine   = { lineId, itemId, qty, size?, modifierIds: string[], comboId?, slotSelections?,
               needsReview?: { reason: "ambiguous_item" | "missing_size", candidates: string[] } }
Op = { type: "add", itemId, qty, size?, modifierIds?, comboId?, slotSelections?, needsReview? }
   | { type: "update", lineId, qty?, size?, modifierIds?, itemId? }
   | { type: "remove", lineId }
   | { type: "clear" }
   | { type: "checkout" }
```

### Modul
Semua modul ditandai **[pure]** (logika murni, mudah dites) atau **[io]** (bersentuhan dengan browser, jaringan, atau provider).

- **Menu Config + schema** [pure]: memuat dan memvalidasi menu, serta membuat katalog ringkas untuk prompt dan daftar ejaan untuk STT. Validasi ini berjalan saat build.
- **Op Validator** [pure]: `validateOps(rawOps, cart, menu)`, hasilnya `{ ops, unrecognized }`.
- **Cart Reducer** [pure]: `applyOps(cart, ops, menu)`, hasilnya cart baru plus snapshot untuk undo. Harga dihitung di sini, termasuk size, modifier, dan paket.
- **Combo Suggester** [pure]: `suggestCombo(cart, menu)`, hasilnya maksimal satu saran beserta besar penghematan. Bersifat deterministik dan tidak memakai LLM.
- **Groq client** [io]: panggil Groq langsung untuk STT dan Interpreter, tanpa lapisan adapter.
- **Order Route** [io]: cek `DEMO_KEY`, batas ukuran, lalu menjalankan STT, Interpreter, dan Validator.
- **Recorder/VAD + Chunk Queue** [io]: mengelola Session, deteksi Utterance, serta pengiriman berurutan.
- **UI**:
  - Cart Panel: baris cart, chip `needsReview`, stepper qty, dan toast undo.
  - Composer: mic besar di zona jempol, indikator level suara, transcript, dan text area.
  - Menu Sheet.
  - Alur Checkout: Ringkasan, Metode, lalu Sukses. QR berlabel "DEMO" dan nomor antrean acak.
- **PWA shell**: cukup manifest + ikon agar tetap "PWA" dan bisa di-install. Tanpa service worker caching, tanpa mode offline, tanpa persistensi cart.

### Perilaku yang sudah dikunci
- **Ambiguitas**: item tetap masuk memakai item default kategori dan size default M, ditandai `needsReview`, dengan chip pilihan inline.
- **Paket**: item yang disebut satu per satu tetap masuk sebagai satuan, lalu muncul satu saran untuk mengubahnya jadi paket. Paket juga bisa disebut langsung.
- **Checkout**: dipicu oleh Op `checkout` (dari ucapan "udah itu aja") atau tombol Bayar. Tidak ada transaksi nyata.
- **Bahasa UI**: Bahasa Indonesia, casual tapi jelas.
- **Desktop**: layout mobile ditampilkan di tengah layar dengan lebar maksimal sekitar 480px.

### Menu demo (brand fiktif "Burger Ngebut", ±18 item)
| Kategori | Item | Harga |
|---|---|---|
| Burger | Burger Keju | 25k |
| Burger | Double Burger Keju | 38k |
| Burger | Burger Ayam Crispy | 28k |
| Burger | Burger Ikan | 30k |
| Burger | Ngebut Spesial (signature) | 45k |
| Ayam | Ayam Goreng 1pc | 22k |
| Ayam | Ayam Goreng Pedas 1pc | 23k |
| Ayam | Nugget 6pc | 20k |
| Nasi | Nasi Putih | 6k |
| Sides | Kentang Goreng | S 12k / M 17k / L 22k |
| Minuman | Cola | S 10k / M 13k / L 16k (modifier: tanpa es, less ice) |
| Minuman | Es Teh Manis | S 8k / M 10k / L 12k |
| Minuman | Kopi Susu | 18k |
| Minuman | Air Mineral | 7k |
| Dessert | Es Krim Cone | 8k |
| Dessert | Sundae Cokelat | 15k |
| Dessert | Pie Apel | 12k |
| Paket | Paket Burger: burger pilihan + kentang M + minuman M | ±hemat 8k |
| Paket | Paket Ayam: ayam + nasi + minuman M | ±hemat 6k |

**Foto**: AI-generated dengan gaya seragam (angle 3/4, background solid warna hangat, satu item per foto, WebP sekitar 800px). Tidak ada aset McD di repo.

---

## Testing Decisions
- **Prinsip**: tes hanya perilaku dari luar. Input berupa kalimat, Op, dan cart, lalu yang dicek adalah cart, total, dan saran yang dihasilkan. Struktur internal tidak dites. Tidak ada snapshot UI.
- **Unit test hanya untuk yang terlihat salah di kamera**, yaitu total harga dan isi keranjang. Seam-nya:
  1. **`applyOps` + `validateOps`**: kumpulan skenario Op diterapkan ke cart, lalu dicek cart dan totalnya. Skenarionya meliputi koreksi qty, remove, ganti item, modifier, size, paket, needsReview, dan undo.
  2. **`suggestCombo`**: cek kapan saran muncul dan kapan tidak, serta besar penghematannya.
- **Prior art**: `~/playground/patungan/test/*.test.mjs`. Pola yang dipakai: `node:test` + `assert/strict`, mengimpor file `.ts` langsung.
- **Eval, bukan CI**: `npm run eval` menjalankan sekitar 30 kalimat Indonesia/campur Inggris (termasuk koreksi, angka kata, slang, dan kalimat terpotong) ke pipeline Groq live, lalu membandingkannya dengan Op yang diharapkan. Target ≥90% persis sama. Eval dijalankan sebelum hari rekaman.
- **Uji manual di iPhone** (wajib):
  - Safari tab (bukan standalone): izin mic, capture PCM via AudioWorklet, dan deteksi Utterance (termasuk suku kata pertama tidak terpotong).
  - Latensi dari jeda bicara sampai item muncul, dengan target p50 < 1,5 detik.
  - Demo script lengkap dari kata pertama sampai layar Sukses dalam < 20 detik.

## Out of Scope
- Pembayaran nyata, payload QRIS yang valid, dan sandbox payment gateway.
- Sisi merchant: dashboard dapur, status pesanan real-time, login, dan multi-outlet.
- Database, akun pengguna, dan riwayat order di server.
- Streaming STT yang sebenarnya (WebSocket), serta Web Speech API sebagai engine utama.
- Text-to-speech, yaitu app menjawab dengan suara.
- Multi-bahasa UI (hanya Bahasa Indonesia) dan menu multi-currency.
- Rate limit, allowlist origin, adapter provider, validasi menu saat build, service worker/offline, persistensi cart, panduan fork, dan test untuk route/antrean (semua dipangkas karena proyek ini hanya demo).
- Nama, logo, foto, atau menu McDonald's.

## Further Notes
- **Risiko iOS**:
  - Demo dijalankan dari tab Safari, bukan PWA standalone (izin mic di standalone iOS dilaporkan tidak konsisten).
  - Kalau rekaman di dalam app gagal total, dikte keyboard iOS ke text area bisa jadi fallback.
- **Kuota Groq**: angka di bawah dari tabel base limit di docs (per 2026-11). Limit free tier yang persis dicek di halaman account limits console saat implementasi.
  - `whisper-large-v3`: 20 RPM / 2K RPD / 7.2K detik audio per jam.
  - `gpt-oss-20b`: 30 RPM / 1K RPD / 8K TPM.
  - Satu take demo (6–8 Utterance) kira-kira memakai 8 panggilan STT dan 3–5 panggilan Interpreter (berkat koalesensi).
  - Retake beruntun bisa kena 429. Beri **jeda ~1 menit antar take**, dan sediakan debug overlay (`?debug=1`) yang menampilkan latensi, error terakhir, dan header sisa kuota.
- **Contoh demo script**: *"Mas, dua burger keju, kentangnya large satu, cola dua tapi yang satu tanpa es. Eh burgernya jadi tiga deh. Sama sundae satu. Udah itu aja."* Kalimat ini sekaligus memperlihatkan angka kata, size, modifier per unit, koreksi, saran paket, dan checkout lewat suara.
- **Hal terbuka saat implementasi**:
  - Model LLM Groq yang dipakai (syarat: dukung JSON schema).
  - Nilai threshold VAD dan durasi minimum Utterance.
  - Isi blocklist halusinasi.

