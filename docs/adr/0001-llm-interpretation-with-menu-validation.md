# Kalimat diinterpretasi LLM, divalidasi terhadap Menu Config di server

Kalimat customer diubah jadi Op oleh LLM (Groq) dengan output JSON terstruktur, bukan oleh parser rule-based.

Alasannya, rule-based terlalu rapuh untuk:
- koreksi ("eh jadi tiga", "colanya batal"),
- bahasa campur Indonesia-Inggris,
- kalimat yang terpotong jeda.

Setiap Op hasil LLM divalidasi di server terhadap Menu Config. Item, size, modifier, atau slot Paket yang tidak ada dibuang dan dilaporkan sebagai tidak dikenali, jadi LLM tidak bisa mengarang item. Logika harga, keranjang, dan Combo Suggestion tetap deterministik di kode, bukan di LLM.

## Consequences

- Setiap Utterance butuh panggilan LLM. Limit TPM Groq jadi bottleneck, sehingga interpretasi dikoalesensikan dan prompt dibatasi sekitar 1,2K token.
- Akurasi diukur lewat eval set live (`npm run eval`), bukan lewat unit test.
