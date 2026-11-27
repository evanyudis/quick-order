# Quick Order

Konsep pemesanan ala drive-thru untuk UMKM: customer ngomong atau mengetik kalimat biasa, dan item langsung masuk keranjang.

## Language

### Input suara

**Session**:
Satu rekaman, dari tap mic sampai berhenti. Berhentinya bisa otomatis setelah hening panjang, bisa juga lewat tap stop.
_Avoid_: recording, take

**Utterance**:
Potongan ucapan di antara dua jeda di dalam satu Session. Utterance adalah unit yang diproses.
_Avoid_: chunk, segment, clip

**Carryover**:
Bagian kalimat yang belum lengkap dari Utterance sebelumnya. Bagian ini dibawa ke interpretasi berikutnya.
_Avoid_: buffer, sisa

### Keranjang

**Cart**:
Kumpulan Cart Line milik satu customer yang belum dibayar.
_Avoid_: keranjang belanja, basket, order (sebelum checkout)

**Cart Line**:
Satu baris di Cart, berisi satu item atau satu Paket beserta qty, size, dan modifier-nya.
_Avoid_: cart item, entry

**Op**:
Satu instruksi perubahan Cart: add, update, remove, clear, atau checkout.
_Avoid_: action, command, intent

**Needs Review**:
Tanda pada Cart Line yang masuk dengan asumsi default dan perlu dikonfirmasi customer.
_Avoid_: ambiguous, flagged, warning

**Combo Suggestion**:
Tawaran untuk mengubah beberapa item satuan di Cart menjadi satu Paket yang lebih hemat.
_Avoid_: upsell, promo

### Menu

**Menu Config**:
Satu-satunya sumber kebenaran tentang apa yang bisa dipesan: item, size, modifier, Alias, Paket, harga, dan brand.
_Avoid_: catalog, menu data, products

**Paket**:
Bundel slot per kategori dengan satu harga, misalnya burger + kentang + minuman.
_Avoid_: combo, bundle, set, value meal

**Alias**:
Sebutan lain untuk item atau modifier, termasuk slang lokal.
_Avoid_: synonym, keyword, nickname
