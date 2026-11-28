# STT cloud (Groq Whisper) lewat serverless proxy, bukan Web Speech API

Demo utama berjalan di iPhone Safari. Di sana `webkitSpeechRecognition` masih berstatus partial, laporannya tidak konsisten di PWA standalone, dan hasil interimnya tidak bisa diandalkan.

Karena akurasi diprioritaskan, audio tiap Utterance (WAV 16kHz) dikirim ke satu Vercel function. Function itu memanggil Groq `whisper-large-v3` dengan API key yang disimpan di server.

## Consequences

- App tidak lagi "full static". Bentuknya jadi frontend static ditambah satu function, tetap tanpa database.
- Endpoint dikunci dengan `DEMO_KEY` (hanya Evan yang pegang) dan batas ukuran. Repo dan URL tetap publik, tapi kuota tidak bisa dibakar orang lain.
- Proyek ini hanya demo, jadi Groq dipanggil langsung tanpa lapisan adapter.

## Considered Options

- **Web Speech API**: gratis dan real-time, tapi tidak bisa diandalkan di iOS.
- **OpenRouter Whisper**: berbayar, walau murah.
- **Wispr Flow API**: harga belum terverifikasi.
- **OpenWhispr**: berupa aplikasi desktop, bukan backend web.

**Update (Nov 2026):** `DEMO_KEY` dihapus. PWA yang di-install di iOS punya storage sendiri dan selalu mulai dari `start_url`, jadi key tidak pernah sampai dan app terkunci. Penggantinya: endpoint hanya menerima request dari halaman app sendiri (cek `Origin`) dengan batas 30 kalimat per IP per 10 menit (`lib/guard.ts`), plus `VOICE_DISABLED` sebagai saklar darurat. `GROQ_API_KEY` tetap hanya di env server, jadi clone dan fork tidak pernah membawanya.
