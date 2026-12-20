# CafeVin API - Mini Project 3 (Back End)

REST API untuk **PT Kreativa Inovasi** (tema: menu kafe CafeVin) hasil lanjutan Week 2. Pada Week 3 ditambahkan:

| Fitur | Teknologi |
|---|---|
| Autentikasi & otorisasi | JWT (`jsonwebtoken`), hashing `bcrypt` |
| Kepemilikan data (ownership) | Relasi 1-to-N `User` -> `Item` (Prisma) |
| Anti brute-force | `express-rate-limit` |
| Upload gambar | `multer` (disk storage) |
| Email selamat datang | `nodemailer` + Mailtrap Sandbox |

**Stack:** Node.js, Express 5, Prisma 6, MySQL.

---

## 1. Cara Menjalankan

```bash
# 1. Install dependency
npm install

# 2. Salin env lalu isi nilainya
cp .env.example .env

# 3. Buat database di MySQL (mis. cafevin), lalu jalankan migrasi
npx prisma migrate deploy      # atau: npm run migrate
npx prisma generate

# 4. Isi data awal (1 user demo + 5 kategori + 25 item)
npm run seed

# 5. Jalankan server
npm run dev                    # development (nodemon)
npm start                      # production
```

Server berjalan di `http://localhost:3000`. Cek: `GET /api/health`.

Akun demo hasil seed: `admin@cafevin.test` / `password123`.

### Environment Variable (`.env`)

| Variabel | Keterangan |
|---|---|
| `DATABASE_URL` | Koneksi MySQL, mis. `mysql://root:@localhost:3306/cafevin` |
| `PORT` | Port server (default 3000) |
| `CORS_ORIGIN` | Origin yang diizinkan (default `*`) |
| `JWT_SECRET` | **Wajib.** Kunci penanda tangan token. Server menolak start jika kosong |
| `JWT_EXPIRES_IN` | Masa berlaku token (default `1d`) |
| `AUTH_RATE_MAX` | Maks percobaan gagal login/register per jendela (default 10) |
| `AUTH_RATE_WINDOW_MIN` | Lebar jendela dalam menit (default 15) |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASS` | Kredensial SMTP Mailtrap Sandbox |
| `MAIL_FROM` | Alamat pengirim email |

Membuat `JWT_SECRET` acak:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### Setup Mailtrap Sandbox

1. Daftar di <https://mailtrap.io>, buka **Email Testing -> Inboxes -> My Inbox**.
2. Pada tab **SMTP Settings**, pilih integrasi **Nodemailer**.
3. Salin `Host`, `Port`, `Username`, `Password` ke `.env` (`MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASS`).
4. Setelah register berhasil, email "Selamat datang di CafeVin!" muncul di inbox Mailtrap.

Jika kredensial kosong/salah atau Mailtrap down, **registrasi tetap berhasil**; error hanya dicatat di log server.

---

## 2. Daftar Endpoint

Base URL: `http://localhost:3000/api`. Format respons sukses: `{ success, message, data, metadata? }`; error: `{ success:false, message, errors? }`.

### Auth

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| POST | `/auth/register` | Publik + rate limit | Body JSON: `name?`, `email`, `password` (min 8). 201, kirim welcome email |
| POST | `/auth/login` | Publik + rate limit | Body JSON: `email`, `password`. 200 + `data.token` |
| GET | `/auth/me` | Token | Profil user dari token |

### Items

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| GET | `/items` | Publik | Query: `search`, `categoryId`, `sortBy` (`name`/`price`/`createdAt`), `sortOrder`, `page`, `pageSize` |
| GET | `/items/me` | Token | Item milik user yang login (query sama dengan di atas) |
| GET | `/items/:id` | Publik | Detail item |
| POST | `/items` | Token | `multipart/form-data` atau JSON. Pemilik otomatis = user login |
| PUT | `/items/:id` | Token + **pemilik** | Ganti seluruh field (`name`, `price`, `categoryId` wajib) |
| PATCH | `/items/:id` | Token + **pemilik** | Ubah sebagian field dan/atau gambar |
| DELETE | `/items/:id` | Token + **pemilik** | 204. Gambar ikut dihapus |

Field form-data item: `name`, `description`, `price`, `categoryId`, `isAvailable`, dan file pada field **`image`** (JPEG/PNG/WEBP/GIF, maks **2 MB**). Gambar diakses di `http://localhost:3000/uploads/<nama-file>`.

### Categories

`GET` publik. `POST/PUT/PATCH/DELETE` memerlukan token (semua user login boleh, karena kategori tidak dimiliki per user).

### Kode Status Penting

| Kode | Arti |
|---|---|
| 400 | Validasi gagal / file bukan gambar |
| 401 | Token hilang, tidak valid, atau kedaluwarsa; login salah |
| 403 | Mengubah/menghapus item milik user lain |
| 404 | Data tidak ditemukan |
| 409 | Email sudah terdaftar |
| 413 | Gambar lebih dari 2 MB |
| 429 | Terlalu banyak percobaan (rate limit) |

---

## 3. Pengujian dengan Postman

1. Import `postman_collection.json`.
2. Pastikan `npm run seed` sudah dijalankan dan server hidup.
3. Pada variabel koleksi, isi `jwtSecret` dengan nilai `JWT_SECRET` di `.env` (hanya dipakai untuk membuat token kedaluwarsa pada skenario 2.4).
4. Jalankan seluruh koleksi dengan **Collection Runner** (urut folder 1 sampai 4). Setiap request punya test otomatis.
5. Skenario upload memakai file di folder `samples/`. Jika Postman tidak menemukan file, pilih ulang pada field `image`.

Folder 4 (rate limit) mengulang request login salah sampai server membalas 429. Karena penghitung ada di memori, **restart server** sebelum menjalankan koleksi untuk kedua kalinya.

Alur yang diuji: Register -> Login (dapat token) -> Protected route (token via header) -> Upload gambar -> Verifikasi ownership (User B ditolak 403) -> Cleanup file -> Rate limit.

---

## 4. Struktur Folder

```
TPM_BE_MiniProject3_KevinCiang_5/
├── prisma/
│   ├── schema.prisma            # model User, Category, Item (+ relasi)
│   ├── migrations/              # SQL migrasi
│   └── seed.js                  # data awal
├── src/
│   ├── config/
│   │   ├── app.config.js        # semua konfigurasi dari .env
│   │   ├── multer.js            # storage, filter, batas ukuran
│   │   └── mailer.js            # transporter Nodemailer + welcome email
│   ├── controllers/             # authController, itemController, categoryController
│   ├── routes/                  # index, authRoutes, itemRoutes, categoryRoutes
│   ├── middlewares/             # authMiddleware, upload, rateLimiter, errorHandler, validator
│   └── utils/                   # prismaClient, AppError, response, pagination, fileHelper
├── samples/                     # file contoh untuk uji upload
├── uploads/.gitkeep             # folder penyimpanan gambar (isi tidak masuk Git)
├── app.js                       # penyusunan aplikasi Express
├── server.js                    # entry point (app.listen)
├── .env / .env.example
├── postman_collection.json
├── PENJELASAN_KODE.md           # penjelasan lengkap alur & fungsi kode
└── README.md
```

Penjelasan detail setiap file ada di **[PENJELASAN_KODE.md](./PENJELASAN_KODE.md)**.

---

## 5. Catatan Keamanan

- Password di-hash dengan bcrypt, tidak pernah dikembalikan di respons.
- Pesan login sama untuk "email tidak ada" dan "password salah" (mencegah enumerasi akun).
- Algoritma JWT dikunci ke HS256 (menolak token `alg: none`).
- Pemilik item selalu diambil dari token, bukan dari body request.
- Nama file upload acak, ekstensi ditentukan dari MIME type, dan isi file dicek (magic bytes).
- Jika aplikasi di belakang reverse proxy (Nginx, dsb.), atur `app.set("trust proxy", 1)` agar rate limit membaca IP klien yang benar.
