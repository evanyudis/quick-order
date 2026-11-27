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
