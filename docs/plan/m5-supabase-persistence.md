# m5-supabase-persistence — PRD & Workflow: Supabase Persistence & RLS Moderation

**Spec Reference:** `docs/build-spec.md` §1 & §2.5, `docs/decisions.md` (ADR-003, ADR-004), `docs/architecture.md` §1  
**Status:** `done`  
**Target Architecture:** `React 19 + Vite 6 SPA -> src/services/storageService.ts -> Supabase PostgreSQL + Storage + RLS`

> **Catatan Penomoran:** Dokumen lama (`docs/build-spec.md`, `docs/decisions.md`, `docs/architecture.md`) sempat menyebut migrasi backend Supabase ini sebagai `M2`. Pada roadmap aktif (`docs/roadmap.md`), milestone ini resmi berada di **`M5`**.

---

## 1. Ringkasan Produk (PRD Overview)

### Problem Statement
Saat ini seluruh persistensi di `src/services/storageService.ts` hanya menyimpan data di `window.localStorage` browser pengunjung:
- Pesan dari form **Hubungi Saya** tidak pernah sampai ke pemilik portofolio secara terpusat.
- Komentar **Guestbook** dan **Like** hanya terlihat di perangkat masing-masing pengunjung.
- Avatar yang diunggah disimpan sebagai string base64 DataURL `128×128` JPEG di `localStorage`, sehingga tidak persisten lintas perangkat dan rawan memenuhi kuota browser.

### Goals
1. **Persistensi PostgreSQL Nyata:** Menyimpan pesan kontak (`contact_messages`), komentar guestbook (`guestbook_comments`), dan status like per pengunjung (`guestbook_comment_likes`) di Supabase PostgreSQL.
2. **Penyimpanan Avatar Terpisah:** Mengunggah avatar hasil kompresi klien (`128×128` JPEG Blob) ke bucket publik Supabase Storage (`guestbook-avatars`), menggantikan inline base64 DataURL.
3. **Keamanan di Level Database:** Menerapkan Row-Level Security (RLS), prinsip *least privilege* (`REVOKE`/`GRANT` eksplisit), validasi `CHECK` constraint, dan RPC atomik `toggle_comment_like` agar pengunjung anonim tidak dapat membaca pesan kontak privat atau memanipulasi komentar.
4. **Zero UI Rewrite:** Mempertahankan kontrak fungsi async di `src/services/storageService.ts` (ADR-003) sehingga migrasi hanya membutuhkan penyesuaian minor di `src/sections/ContactSection.tsx` (teks feedback, loading/error state, dan lock tombol like saat request berjalan).
5. **Dual-Mode Resilience:** Adapter Supabase aktif otomatis saat `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY` tersedia; jika tidak disetel, aplikasi kembali ke mode `localStorage` sehingga pengembangan offline dan `tests/e2e/m0-bootstrap.e2e-spec.ts` tetap hijau. Sementara itu, `tests/e2e/m5-supabase-persistence.e2e-spec.ts` **wajib** berjalan terhadap instance Supabase/PostgreSQL nyata tanpa mock DB (ADR-004).

### Non-Goals (M5 MVP)
- Tidak ada fitur registrasi/login untuk pengunjung publik (guestbook tetap bebas diisi tanpa akun).
- Tidak ada langganan Realtime WebSocket pada MVP (cukup *fetch-on-mount* dan *refresh-on-submit*).
- Tidak ada server notifikasi email kustom pada MVP (opsi lanjutan terpisah melalui Database Webhook / Edge Function).
- Tidak ada halaman moderasi `/admin` pada MVP — moderasi dilakukan langsung melalui Supabase Studio Dashboard atau klien admin terautentikasi. Halaman `/admin` dicatat sebagai opsi lanjutan **`M5e`**.

---

## 2. Roles, Access Control (RBAC / RLS Matrix) & Security Guardrails

### Matriks Akses

| Resource | `anon` (Pengunjung Publik) | `admin` (`authenticated` + `app_metadata.role = 'admin'`) |
| :--- | :--- | :--- |
| `public.contact_messages` | `INSERT` saja (tidak boleh `SELECT`, `UPDATE`, `DELETE`) | `SELECT`, `UPDATE` (`is_read`), `DELETE` |
| `public.guestbook_comments` | `SELECT` (hanya `is_hidden = false`), `INSERT` (wajib `is_admin = false`, `is_pinned = false`, `is_hidden = false`, `likes_count = 0`) | `SELECT` (semua baris), `INSERT` (boleh `is_admin = true`), `UPDATE` (pin/hide/edit), `DELETE` |
| `public.guestbook_comment_likes` | Tidak ada akses tabel langsung (mutasi & baca status lewat RPC) | `SELECT`, `DELETE` |
| `public.toggle_comment_like` (RPC) | `EXECUTE` (hanya pada komentar yang ada dan `is_hidden = false`) | `EXECUTE` |
| `public.get_visitor_liked_comment_ids` (RPC opsional) | `EXECUTE` (scoped ke `p_visitor_token`) | `EXECUTE` |
| `storage.objects` (`guestbook-avatars`) | `SELECT` (public read), `INSERT` (folder `avatars/`, MIME & ukuran tervalidasi; tanpa `UPDATE`/upsert & tanpa `DELETE`) | `SELECT`, `INSERT`, `UPDATE`, `DELETE` |

### Predikat Admin Kanonis
```sql
(
  (select auth.jwt()) -> 'app_metadata' ->> 'role'
) = 'admin'
```

### Security Guardrails Wajib
1. **Jangan gunakan `user_metadata` untuk otorisasi:** `raw_user_meta_data` dapat diubah oleh pengguna sendiri. Klaim peran admin **wajib** disimpan di `raw_app_meta_data` / `app_metadata`.
2. **Jangan gunakan `auth.role()`:** Gunakan klausa eksplisit `TO anon` dan `TO authenticated` pada setiap policy.
3. **Optimasi initPlan RLS:** Bungkus pemanggilan `auth.jwt()` / `auth.uid()` di dalam `(select ...)` agar dievaluasi sekali per query, bukan per baris.
4. **RLS aktif + least privilege:** Aktifkan `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` pada semua tabel di skema `public`, lalu cabut privilege default yang tidak perlu dan berikan `GRANT` eksplisit minimal per peran (`anon` tidak diberi `SELECT`/`UPDATE`/`DELETE` pada `contact_messages` dan tidak diberi `UPDATE`/`DELETE` pada `guestbook_comments`).
5. **Kunci klien aman:** Jangan pernah menaruh `service_role` atau secret key di env `VITE_*`. Frontend hanya boleh menggunakan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY`.
6. **Keamanan RPC `SECURITY DEFINER`:** `toggle_comment_like` berjalan dengan `SECURITY DEFINER` dan `SET search_path = ''`, memvalidasi input secara ketat (menolak komentar yang tidak ada atau `is_hidden = true`), diikuti `REVOKE ALL ON FUNCTION ... FROM PUBLIC` dan `GRANT EXECUTE ... TO anon, authenticated`.
7. **Kebijakan Storage ketat:** Bucket `guestbook-avatars` diset `public = true`, `allowed_mime_types = ['image/jpeg', 'image/png', 'image/webp']`, `file_size_limit = 2097152` (2 MB batas server; klien tetap memvalidasi `<= 5 MB` pra-kompresi lalu resize ke `128×128` JPEG). Peran `anon` tidak memiliki izin `UPDATE` (upsert/overwrite) maupun `DELETE` sehingga tidak dapat menimpa atau menghapus avatar milik pengunjung lain.
8. **Supply-chain hygiene:** Pin versi `@supabase/supabase-js` dan commit `package-lock.json`.

---

## 3. End-to-End Workflows

### Workflow A — Pengiriman Form Kontak (`contact_messages`)

```mermaid
sequenceDiagram
    actor Visitor
    participant UI as "ContactSection.tsx"
    participant SVC as "storageService.ts"
    participant API as "Supabase Data API"
    participant DB as "Postgres (contact_messages)"

    Visitor->>UI: Isi nama, email, pesan & klik Kirim
    UI->>SVC: submitContactMessage(payload)
    SVC->>SVC: Trim & validasi input (+ cek honeypot jika aktif)
    SVC->>API: INSERT (return=minimal, tanpa .select())
    API->>DB: Evaluasi RLS WITH CHECK + CHECK constraints
    alt Valid
        DB-->>API: 201 Created (tanpa row body)
        API-->>SVC: OK
        SVC-->>UI: Kembalikan ContactMessage (id & createdAt lokal)
        UI-->>Visitor: Tampilkan "Pesan berhasil dikirim."
    else Tidak valid / ditolak RLS
        DB-->>API: 400 / 42501 Error
        API-->>SVC: Error
        SVC-->>UI: Throw pesan error ramah pengguna
        UI-->>Visitor: Tampilkan alert error
    end
```

> **Penting (Pitfall RLS `42501`):** Karena peran `anon` **tidak** memiliki policy `SELECT` pada `contact_messages`, pemanggilan `.insert(...).select()` akan gagal dengan error RLS `42501`. `submitContactMessage` wajib menggunakan `.insert(...)` tanpa `.select()` (`return=minimal`), lalu mengembalikan objek konfirmasi dengan `id`/`createdAt` sisi klien (atau menggunakan `crypto.randomUUID()` jika diperlukan).

### Workflow B — Komentar Guestbook & Unggah Avatar

```mermaid
sequenceDiagram
    actor Visitor
    participant UI as "ContactSection.tsx"
    participant SVC as "storageService.ts"
    participant ST as "Storage (guestbook-avatars)"
    participant DB as "Postgres (guestbook_comments)"

    Visitor->>UI: Isi nama, komentar, opsional foto (<= 5 MB)
    UI->>SVC: addComment(payload)
    SVC->>SVC: Trim & validasi author/message
    opt Ada avatarFile
        SVC->>SVC: Validasi image/* & resize canvas 128x128 JPEG Blob
        SVC->>ST: Upload ke avatars/<uuid>.jpg (tanpa upsert)
        ST-->>SVC: Public URL avatar
    end
    SVC->>DB: INSERT (is_admin=false, is_pinned=false, is_hidden=false)
    alt Insert berhasil
        DB-->>SVC: Row tersimpan
        SVC->>DB: SELECT komentar (is_hidden=false) ORDER BY is_pinned DESC, created_at DESC
        DB-->>SVC: Daftar komentar terbaru
        SVC-->>UI: Update state komentar
        UI-->>Visitor: Komentar tampil & form direset
    else Insert gagal setelah upload avatar
        DB-->>SVC: Error (400 / 42501)
        Note over SVC,ST: Catat/log orphan path agar dibersihkan admin (anon tidak boleh DELETE)
        SVC-->>UI: Throw error ramah pengguna
        UI-->>Visitor: Tampilkan alert error
    end
```

### Workflow C — Toggle Like Atomik (RPC)

```mermaid
sequenceDiagram
    actor Visitor
    participant UI as "ContactSection.tsx"
    participant LS as "localStorage (visitor token)"
    participant SVC as "storageService.ts"
    participant RPC as "RPC toggle_comment_like"
    participant DB as "Postgres (comments + likes)"

    Visitor->>UI: Klik tombol Heart pada komentar
    UI->>UI: Disable tombol like komentar tersebut (in-flight lock)
    UI->>SVC: toggleCommentLike(commentId)
    SVC->>LS: Baca atau buat UUID portfolio_visitor_token
    SVC->>RPC: CALL toggle_comment_like(p_comment_id, p_visitor_token)
    RPC->>DB: Cek komentar ada & is_hidden = false
    alt Belum di-like
        RPC->>DB: INSERT guestbook_comment_likes + likes_count + 1
        DB-->>RPC: likes_count baru, liked_by_me = true
    else Sudah di-like
        RPC->>DB: DELETE guestbook_comment_likes + GREATEST(0, likes_count - 1)
        DB-->>RPC: likes_count baru, liked_by_me = false
    end
    RPC-->>SVC: { likes_count, liked_by_me }
    SVC-->>UI: Update item komentar & buka lock tombol
    UI-->>Visitor: Sinkron angka like & status aktif
```

### Workflow D — Moderasi Admin

```mermaid
flowchart TD
    A["Owner Login (Supabase Studio / Authenticated Admin)"] --> B{"Pilih Panel"}
    B -->|"contact_messages"| C["Tinjau pesan masuk (ORDER BY created_at DESC)"]
    C --> D["Tandai is_read = true atau DELETE spam"]
    B -->|"guestbook_comments"| E["Tinjau semua komentar (termasuk is_hidden)"]
    E --> F["Pin komentar (is_pinned = true) / Balas (is_admin = true)"]
    E --> G["Sembunyikan (is_hidden = true) atau DELETE permanen"]
    G --> H["Hapus file avatar orphan di bucket guestbook-avatars"]
```

### Workflow E — Alur Kerja Rekayasa & Deployment

```mermaid
flowchart LR
    S0["Putuskan OQ-003"] --> S1["M5a: Schema, RLS, RPC, Storage + Advisors + Migration"]
    S1 --> S2["M5b: supabaseClient + Adapter storageService.ts"]
    S2 --> S3["M5c: Polish UI ContactSection.tsx"]
    S3 --> S4["M5d: Real-DB E2E + Gates + Visual QA"]
    S4 --> S5["Push Migration + Set Vercel Env + Smoke Test Produksi"]
```

---

## Acceptance Criteria
- [x] Migrasi SQL terversi di `supabase/migrations/`, RLS aktif pada semua tabel skema `public`, dan `supabase db advisors` / MCP `get_advisors` bersih tanpa peringatan keamanan/RLS.
- [x] `contact_messages`: peran `anon` dapat `INSERT` pesan valid (trim tidak kosong, format email valid, batas panjang karakter); `anon` ditolak saat `SELECT`, `UPDATE`, dan `DELETE`; `admin` dapat `SELECT`, `UPDATE(is_read)`, dan `DELETE`.
- [x] `guestbook_comments`: peran `anon` dapat `SELECT` komentar yang `is_hidden = false` terurut `is_pinned DESC, created_at DESC`, dan `INSERT` komentar non-admin, non-pinned, terlihat; `anon` tidak bisa memalsukan `is_admin = true` / `is_pinned = true` maupun melakukan `UPDATE`/`DELETE`; `admin` dapat melakukan pin, hide, delete, dan posting sebagai admin.
- [x] `guestbook_comment_likes` + RPC `toggle_comment_like`: toggle bersifat atomik dan idempoten per `(comment_id, visitor_token)`, menjaga `likes_count >= 0`, mencegah inflasi double-like, serta menolak `comment_id` yang tidak valid atau tersembunyi.
- [x] Bucket Storage `guestbook-avatars`: klien melakukan crop/resize `128×128` JPEG Blob dan mengunggah lewat Storage API; server membatasi MIME dan ukuran file (`<= 2 MB`); `anon` tidak dapat menimpa atau menghapus avatar.
- [x] `src/services/storageService.ts` mempertahankan seluruh signature TypeScript yang diekspor dan fallback bersih ke `localStorage` ketika env Supabase tidak disetel (menjaga `tests/e2e/m0-bootstrap.e2e-spec.ts` tetap lulus).
- [x] `src/sections/ContactSection.tsx` menangani loading awal, error state, in-flight lock tombol like, dan teks konfirmasi yang akurat tanpa Tailwind maupun melanggar `DESIGN.md`.
- [x] Suite real-DB E2E `tests/e2e/m5-supabase-persistence.e2e-spec.ts` lulus terhadap instance Supabase/PostgreSQL nyata (happy path, uji negatif RLS `401/403`, constraint `400/409`, dan validasi Storage).
- [x] Seluruh gate lulus (`npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:e2e`, `vibecode check .`) dan Visual QA desktop/mobile menghasilkan `0` `[OPEN]` pada `docs/screens/problems.txt`.

## Gate
- [x] `lint` (`npm run lint`)
- [x] `typecheck` (`npm run typecheck`)
- [x] `build` (`npm run build`)
- [x] `e2e` (`npm run test:e2e` — termasuk real Supabase/PostgreSQL untuk `m5-supabase-persistence.e2e-spec.ts`)
- [x] `advisors` (`supabase db advisors` / MCP `get_advisors` — nol peringatan keamanan/RLS tak terduga; hanya `WARN` yang memang disengaja pada 2 RPC `SECURITY DEFINER` dengan `search_path = ''`)
- [x] `vibecode check` (`vibecode check .`)
- [x] Browser Visual QA (`docs/screens/problems.txt` memiliki `0` `[OPEN]` untuk milestone `M5`)

## Slices
| Slice | Scope | Status |
| :--- | :--- | :--- |
| `M5a` | Setup proyek/env Supabase (`.env.example`), skema PostgreSQL (`contact_messages`, `guestbook_comments`, `guestbook_comment_likes`), index, RLS policies, RPC `toggle_comment_like`, bucket & policy Storage `guestbook-avatars`, cek `get_advisors`, commit migrasi di `supabase/migrations/`, dan E2E awal skema/RLS di `tests/e2e/m5-supabase-persistence.e2e-spec.ts` | `done` |
| `M5b` | Instal `@supabase/supabase-js` versi pinned, buat `src/services/supabaseClient.ts` & adapter Supabase di balik `src/services/storageService.ts` (insert kontak tanpa `.select()`, fetch/insert guestbook, upload Blob avatar, toggle like RPC, fallback `localStorage` jika env kosong), serta E2E level service terhadap DB nyata | `done` |
| `M5c` | Polish `src/sections/ContactSection.tsx` (salinan feedback dinamis sesuai mode, state loading/error daftar komentar, lock tombol like saat in-flight, error handling upload avatar) sesuai `DESIGN.md` & `unslop-ui` | `done` |
| `M5d` | Regresi penuh & verifikasi real-DB E2E (`lint`, `typecheck`, `build`, `test:e2e`, `vibecode check .`), Browser Visual QA Desktop (`1280px`) & Mobile (`390px`), konfigurasi env Vercel, serta sinkronisasi `docs/roadmap.md`, `docs/decisions.md`, dan `docs/open-questions.md` | `done` |
| `M5e` | *(Opsional — ditunda sampai disetujui user)* Halaman moderasi `/admin` minimal dengan Supabase Auth (`app_metadata.role = 'admin'`) | `skipped` |
| `M5f` | Cleanup avatar orphan (`cleanup-orphan-avatar` Edge Function + `is_recent_orphan_avatar` RPC) & notifikasi email pesan kontak (`pg_net` + Vault trigger -> `notify-contact-message` Edge Function -> Resend API), migrasi `20261222000002_m5_email_webhook_and_cleanup.sql`, serta E2E #9 & #10 | `done` |

---

## Schema

```mermaid
erDiagram
    guestbook_comments ||--o{ guestbook_comment_likes : "has likes"
    contact_messages {
        uuid id PK
        text name
        text email
        text message
        boolean is_read
        timestamptz created_at
    }
    guestbook_comments {
        uuid id PK
        text author
        text message
        text avatar_url
        boolean is_admin
        boolean is_pinned
        boolean is_hidden
        integer likes_count
        timestamptz created_at
    }
    guestbook_comment_likes {
        uuid comment_id PK,FK
        uuid visitor_token PK
        timestamptz created_at
    }
```

### Tabel PostgreSQL (`public`)
1. **`public.contact_messages`**
   - `id uuid primary key default gen_random_uuid()`
   - `name text not null` — `check (char_length(btrim(name)) between 1 and 120)`
   - `email text not null` — `check (char_length(btrim(email)) between 3 and 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')`
   - `message text not null` — `check (char_length(btrim(message)) between 1 and 2000)`
   - `is_read boolean not null default false`
   - `created_at timestamptz not null default now()`
   - **Index:** `contact_messages_created_at_idx` pada `(created_at desc)`

2. **`public.guestbook_comments`**
   - `id uuid primary key default gen_random_uuid()`
   - `author text not null` — `check (char_length(btrim(author)) between 1 and 80)`
   - `message text not null` — `check (char_length(btrim(message)) between 1 and 1000)`
   - `avatar_url text` — `check (avatar_url is null or avatar_url ~* '^https?://')`
   - `is_admin boolean not null default false`
   - `is_pinned boolean not null default false`
   - `is_hidden boolean not null default false`
   - `likes_count integer not null default 0` — `check (likes_count >= 0)`
   - `created_at timestamptz not null default now()`
   - **Index:** `guestbook_comments_visible_order_idx` (partial composite) pada `(is_pinned desc, created_at desc) where is_hidden = false`

3. **`public.guestbook_comment_likes`**
   - `comment_id uuid not null references public.guestbook_comments(id) on delete cascade`
   - `visitor_token uuid not null`
   - `created_at timestamptz not null default now()`
   - **Primary Key:** `(comment_id, visitor_token)`
   - **Index:** `guestbook_comment_likes_visitor_idx` pada `(visitor_token)`

### RPC Functions
- `public.toggle_comment_like(p_comment_id uuid, p_visitor_token uuid) returns table (likes_count integer, liked_by_me boolean)`
  - `SECURITY DEFINER`, `SET search_path = ''`.
  - Memastikan baris komentar ada dan `is_hidden = false` (jika tidak, `RAISE EXCEPTION`).
  - Mengubah baris di `public.guestbook_comment_likes` dan memperbarui `likes_count` secara atomik dalam satu transaksi (`GREATEST(0, ...)`).
  - `REVOKE ALL FROM PUBLIC; GRANT EXECUTE TO anon, authenticated;`
- `public.get_visitor_liked_comment_ids(p_visitor_token uuid) returns setof uuid` *(opsional)*
  - Untuk menyinkronkan flag `likedByMe` dari DB selain cache lokal `localStorage`.

### Storage Bucket
- **`guestbook-avatars`**
  - `public = true`
  - `file_size_limit = 2097152` (2 MB)
  - `allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']`
  - Naming convention: `avatars/<crypto.randomUUID()>.jpg` (immutable, tanpa upsert).

---

## API & UI Scope

### Environment Variables
- **Frontend (publik, aman diekspos Vite):**
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_PUBLISHABLE_KEY`
- **Test Harness E2E & Admin saja (JANGAN gunakan prefix `VITE_*`, JANGAN di-commit):**
  - `SUPABASE_TEST_URL`
  - `SUPABASE_TEST_PUBLISHABLE_KEY`
  - `SUPABASE_TEST_ADMIN_EMAIL`
  - `SUPABASE_TEST_ADMIN_PASSWORD`
  - `SUPABASE_TEST_SERVICE_ROLE_KEY` *(opsional, khusus setup/teardown cleanup E2E)*

### Modul & Rute
- **Service baru:** `src/services/supabaseClient.ts` (inisialisasi client singleton hanya bila env lengkap).
- **Service diperbarui:** `src/services/storageService.ts` (router adapter Supabase vs fallback `localStorage`).
- **UI diperbarui:** `/#Contact` (`src/sections/ContactSection.tsx`). Tidak ada rute baru pada MVP.
- **Anti-spam / Rate limiting:** Disable tombol saat submit, `CHECK` batas panjang di DB, opsi field honeypot tersembunyi (`website`) yang diam-diam mengabaikan bot; proteksi lanjutan (Turnstile / Edge rate-limit) ditambahkan jika spam muncul pasca-rilis.

---

## E2E Scenarios (`tests/e2e/m5-supabase-persistence.e2e-spec.ts`)
1. **Happy Path Contact Form:** `anon` mengirim pesan valid (tanpa `.select()`), lalu klien admin/service memverifikasi baris tersimpan di `public.contact_messages`.
2. **RBAC Contact Form:** `anon` mencoba `SELECT`, `UPDATE`, dan `DELETE` pada `contact_messages` — wajib ditolak atau menghasilkan `0` baris.
3. **Validasi Contact Form:** Payload nama/pesan kosong/spasi, format email invalid, dan pesan melebihi batas `2000` karakter ditolak oleh `CHECK` constraint DB.
4. **Happy Path Guestbook & Ordering:** `anon` menambahkan komentar dan `getComments()` mengembalikannya tepat di bawah komentar `is_pinned = true`, terurut `is_pinned DESC, created_at DESC`.
5. **RBAC Spoofing & Mutasi Guestbook:** `anon` mencoba `INSERT` dengan `is_admin = true` atau `is_pinned = true` (ditolak RLS `WITH CHECK`), mencoba `UPDATE`/`DELETE` (ditolak), dan memastikan komentar dengan `is_hidden = true` tidak dikembalikan ke `anon`.
6. **Atomic Like Toggle:** `toggle_comment_like` menaikkan `0 -> 1` (`liked_by_me = true`), lalu menurunkan `1 -> 0` (`liked_by_me = false`), memverifikasi panggilan konkuren/berulang dengan `visitor_token` sama tidak bisa melampaui `1`, dan menolak `comment_id` hilang atau `is_hidden = true`.
7. **Storage Avatar Upload:** `anon` mengunggah JPEG valid `<= 2 MB` ke `guestbook-avatars/avatars/<uuid>.jpg` dan membaca public URL (`HTTP 200`); upload MIME invalid (`text/plain`) atau ukuran berlebih ditolak; `anon` ditolak saat overwrite/delete; `admin` berhasil menghapus objek uji.
8. **Admin Moderation:** Klien JWT dengan `app_metadata.role = 'admin'` dapat membaca/menandai baca/menghapus `contact_messages`, mem-pin/menyembunyikan/menghapus `guestbook_comments`, serta mengirim komentar `is_admin = true`.
9. **Isolasi & Cleanup Data Uji:** Hook `after()` menghapus seluruh baris uji di tabel DB dan seluruh objek avatar uji di Storage agar database tetap bersih.

---

## Pre-Implementation Decisions & Rollback Plan

### 3 Keputusan yang Perlu Dikunci Sebelum `M5a` (`OQ-003`)
1. **Target instance Supabase:** Proyek Supabase Cloud (Hosted) atau Docker lokal (`supabase start`) untuk pengembangan & E2E?
2. **Permukaan moderasi:** Cukup Supabase Studio Dashboard (MVP) atau sekaligus membangun halaman `/admin` (`M5e`)?
3. **Level anti-spam awal:** Cukup validasi constraint DB + honeypot tersembunyi, atau langsung memasang Cloudflare Turnstile?

### Rollback Plan
Jika terjadi kendala setelah rilis produksi, hapus `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY` pada environment variable Vercel lalu redeploy — SPA akan otomatis kembali menggunakan mode fallback `localStorage` tanpa downtime.
