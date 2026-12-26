# DESIGN.md — Dark Interactive Portfolio Design System

Referensi arsitektur & visual utama: `https://www.alfari.my.id/` (diadaptasi menjadi kode modular dengan data **Dewa Putu Putra Adnyana**).

## 1. Color Palette (`src/styles/tokens.css`)
Palet **Warm Charcoal & Editorial** (dark-only, tanpa light toggle, tanpa dark-navy/electric-blue neon):

- **Base & Canvas**:
  - `--col-topo-bg: #111110` (fill dasar canvas kontur isobar)
  - `--col-bg: #111110` (background utama dokumen)
  - `--col-page: #111110` (kanvas halaman)
  - `--col-bg2: #141413` (background sekunder)
  - `--col-preloader: #111110` (overlay preloader)
  - `--col-footer: #111110` (footer)
- **Surfaces (matte warm charcoal)**:
  - `--col-surface: #1A1A18`, `--col-surface-solid: #1A1A18` (kartu utama / project / tech / panel kontak)
  - `--col-surface-hover: #20201D`, `--col-surface-elevated: #20201D` (state hover permukaan & kartu)
  - `--col-surface-deep: #141413`, `--col-surface-subtle: #141413` (field input, item komentar, embed wrap, area dalam)
  - `--col-surface-panel: #1A1A18`, `--col-surface-strong: #22221F`, `--col-surface-soft: #1D1D1B`
  - `--col-surface-nav: rgba(20, 20, 19, 0.84)` (floating navbar frosted capsule)
  - `--col-surface-nav-liquid: rgba(17, 17, 16, 0.48)` (liquid glass tint)
  - `--col-surface-tabbar: #1A1A18` (portfolio tab bar)
  - `--col-surface-input: #141413` (input & textarea)
  - `--col-surface-ghost: #1A1A18` (permukaan sekunder)
- **Chips / Pills**:
  - `--col-chip-bg: #22221F`
  - `--col-chip-border: #30302C`
  - `--col-chip-text: #D4D2CA`
- **Accents (monokrom editorial + status emerald terbatas)**:
  - `--col-accent: #F4F3EF` (primary CTA & active tab indicator)
  - `--col-accent-hover: #E5E3DC` (hover primary CTA)
  - `--col-accent-ink: #111110` (teks di atas tombol primary / tab aktif)
  - `--col-status: #34D399` (emerald kalem khusus indikator status / prompt terminal / feedback sukses / state copied)
  - `--col-danger: #F87171` (error / muted audio icon)
  - `--col-like: #E87990` (tombol like komentar)
  - `--col-blue: var(--col-accent)` *(legacy alias untuk kompatibilitas `scripts/lint.mjs`)*
- **Text**:
  - `--col-white: #F4F3EF`, `--col-text: #F4F3EF` (teks utama editorial off-white)
  - `--col-muted: #A8A69F` (teks sekunder, paragraf About/Hero, sapaan, typewriter, label navigasi)
  - `--col-meta: #8E8E88` (periode/status monospace experience, tahun kartu, metadata komentar & tech category)
  - `--col-subtle: #787670`, `--col-faint: #787670` (placeholder & copyright footer)
- **Borders & Shadows**:
  - `--col-border: #232320` (pemisah hairline antar section)
  - `--col-border-card: #2A2A27` (hairline border kartu & input)
  - `--col-border-strong: #33332F` (border tombol sekunder, modal, navbar)
  - `--col-border-hover: #3A3A35` (border hover kartu & tombol)
  - `--col-border-focus: #F4F3EF` (border fokus input & outline aksesibilitas)
  - `--shadow-card: none`, `--shadow-inset-top: none` (tanpa glow berwarna atau colored `box-shadow`)
- **Contour Lines**:
  - `--col-topo-line: #232320` (desktop `>767px`)
  - `--col-topo-line-mobile: #282824` (mobile `<=767px`)
- **Text Selection**: `#F4F3EF` background dengan teks `#111110`

## 2. Typography & Scale
Referensi memakai `Inter` (300–700), `Space Grotesk` (500–700), `JetBrains Mono` (400–700), dan `Verdana` pada `.section-display-title`. Proyek ini tetap memakai:
- **Display**: `--font-display: "Space Grotesk", "Inter", system-ui, sans-serif`
- **Body**: `--font-body: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`
- **Monospace**: `--font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace`
- **Lanyard Artwork**: `Oswald` (`600;700`, tetap dimuat di `index.html` untuk tekstur kartu 3D)

Skala:
- **Hero H1 (`.hero-title`)**: `clamp(2.85rem, 5.6vw, 4.85rem)`, weight `600`, line-height `1.04`, letter-spacing `-0.03em`
- **Hero Typewriter (`.hero-typewriter`)**: `clamp(1.15rem, 2vw, 1.45rem)`, weight `500`, color `--col-muted`
- **Section Heading (`.section-display-title`)**: `clamp(2.4rem, 4.6vw, 3.85rem)`, weight `600`, line-height `1.06`, letter-spacing `-0.025em`
- **About Name Stack (`.about-name-stack`)**: `clamp(2.6rem, 4.3vw, 4.15rem)`, weight `600`, line-height `0.98`, letter-spacing `-0.035em`
- **Body**: `clamp(1rem, 1.35vw, 1.125rem)` (hero), `clamp(1rem, 1.15vw, 1.08rem)` (about), line-height `1.72`
- **Weight discipline (`unslop-ui` U19)**: Bobot UI/heading dibatasi di `500`–`600` (menghindari bobot `800` dari referensi); hirarki bertumpu pada ukuran dan kontras.

## 3. Borders, Radii, Spacing & Layout
- **Radii**: `--radius-xs: 8px`, `--radius-sm: 10px`, `--radius-md: 12px`, `--radius-lg: 16px`, `--radius-xl: 18px`, `--radius-2xl: 24px`, `--radius-pill: 999px`
- **Containers**: `--container-max: 1400px`, `--hero-max: 1420px`
- **Side padding**: `clamp(20px, 3vw, 40px)`
- **Section vertical rhythm**: `clamp(72px, 6.5vw, 96px)` dengan pemisah hairline `1px` (`--col-border`), sedangkan Hero & About memakai `min-height: 100svh` di desktop.
- **Spacing scale**: 4px / 8px steps (`--space-1`..`--space-16`, `2/6/10/14px` di dalam kontrol)
- **Responsive breakpoints**: `1200px`, `1100px`, `900px`, `767px`, `600px`, `480px`

## 4. Topographic Contour Background Pattern (`TopographicBg.tsx`)
Referensi `alfari.my.id` merender garis kontur isobar secara prosedural (bukan SVG/CSS image) pada `<canvas>` `position: fixed; inset: 0; pointer-events: none;`:
- **Algoritma**: Marching Squares di atas grid `Float32Array` (`cellSize`: `12px` desktop, `16px` mobile).
- **Noise field**: 3D seeded quintic smoothstep value noise (`sampleTopoField` di `src/utils/motionHelpers.ts`, `seed = 7`), 2 oktaf yang berubah bentuk (morphing) sepanjang sumbu `z` dengan drift lateral sangat halus:
  - `valueNoise3d(x * 0.0032 + z * 0.04, y * 0.0032 - z * 0.025, z) * 0.72`
  - `+ valueNoise3d(x * 0.0068 - z * 0.03, y * 0.0068 + 40, z * 1.45 + 17) * 0.28`
- **Hierarki garis (`16` divisi, level `1..15`)**:
  - Major (`level % 5 === 0`): `globalAlpha: 0.48`, `lineWidth: 1`
  - Minor: `globalAlpha: 0.28`, `lineWidth: 0.7`
  - `lineCap: 'round'`, warna stroke `#232320` (desktop) / `#282824` (mobile), canvas fill `#111110`.
- **Performa & aksesibilitas**: Morphing halus frame-rate-independent (`Z_SPEED = 0.12`, delta dihitung dari `lastDrawTs` dengan throttle ~30fps / `32ms`), scroll parallax vertikal halus (`0.18x`) pada desktop (`>767px`) via `computeTopoParallaxOffset`, berhenti saat tab tersembunyi, dan frame statis tunggal tanpa parallax saat `prefers-reduced-motion: reduce` atau mobile (`<=767px`).

## 5. Visual Surface & `unslop-ui` Restraint
- **Optical Liquid Glass Chrome (`LiquidGlass.tsx`)**: Khusus floating `Navbar` pill (desktop & mobile bar), memakai peta refraksi SDF kapsul + SVG `backdrop-filter: url(#...)` dengan dispersi kromatik RGB (`feDisplacementMap` + `feColorMatrix` + `feBlend mode="screen"`) di browser Chromium dan rim specular netral warm charcoal. Firefox/Safari serta dropdown menu mobile (`variant="panel"`) otomatis memakai fallback frosted (`backdrop-filter: blur(16px) saturate(1.35)`). Backdrop lightbox tetap memakai `blur(6px)`. Kartu menggunakan fill matte datar `--col-surface` (`#1A1A18`) dengan hover `--col-surface-hover` (`#20201D`) dan hairline border `1px solid #2A2A27` (hover `#3A3A35`), tanpa gradient biru tua, colored `box-shadow`, atau `text-shadow`.
- **Yang sengaja dihilangkan dari referensi (`unslop-ui`)**:
  - Multi-hue gradient text (`bg-clip-text`) pada H1 & nama About (U17).
  - Colored `box-shadow` glow pada tombol, active tab, dan input fokus (U17).
  - Ambient blurred color blobs di belakang potret About & rainbow conic border glow pada kartu Tech Stack (U17).
  - Label eyebrow uppercase seperti `FIND ME` (U1), ikon dekoratif di dalam tombol teks CTA / feedback banner (U11), dan panah `→` pada tombol internal (U21).
- **Komponen interaktif yang dipertahankan penuh**:
  - **3D Interactive Lanyard (`Lanyard3D.tsx` + `lanyardPhysics.ts`)**: Kartu PTR, fisika pendulum, klik-untuk-flip 180°, tekstur `Oswald` + `profile-nobg.png`, entrance impulse (`heroReady`), scroll-velocity sway, auto-pause WebGL saat offscreen/tab tersembunyi, SFX flip + haptic, dan hint `Geser atau tap kartu` yang hilang setelah interaksi pertama.
  - **Translucent Archive Folders (`GlassFolder.tsx`)**: 2 folder kaca frosted dark-slate transparan (`Projects`, `Certificates`, tanpa `Awards`) sehingga pratinjau di dalamnya terlihat jelas, dengan mobile scroll-peek (`data-peek`) dan haptic.
  - **Interactive Cutout Portrait (`AboutSection.tsx`)**: 3-kolom editorial dengan dual reveal `profile-nobg.png` -> `ironman-suit.png` (hover crosshair di desktop; tap-to-transform WebKit-safe `tap-on`/`tap-off` + hint `Tap foto` di mobile/touch).
  - **Portfolio 3-Tab Bar (`PortfolioSection.tsx`)**: `Projects`, `Certificates`, `Tech Stack` (tanpa tab `Achievements`), satu baris dengan indikator geser di desktop maupun mobile `<=600px`. Kartu Tech Stack interaktif (klik/tap membuka `.tech-detail-panel` dengan catatan pemakaian sesuai bahasa `ID`/`EN`).
  - **Interactive Mini-Terminal (`MiniTerminal.tsx` + `terminalCommands.ts`)**: Dipicu tombol `>_` di Navbar atau `Ctrl+K`/`Cmd+K`; modal tengah di desktop, Bottom Sheet dengan quick-command chips yang dapat di-tap di mobile, lazy-loaded & bilingual (`ID`/`EN`).
  - **Bilingual Switch (`useLanguage.tsx` + `i18n.ts`)**: Toggle monospace `ID`/`EN` di Navbar (desktop & mobile) yang persisten di `localStorage` dan menyinkronkan `document.documentElement.lang`.
  - **SEO & Share Preview (`index.html` + `public/`)**: `favicon.svg`, `apple-touch-icon.png` (`180×180`), `og-image.png` (`1200×630`), `robots.txt`, `sitemap.xml`, canonical URL, dan JSON-LD `Person`.
  - **Spotify Section (`SpotifySection.tsx`)**: Playlist asli dengan IFrame API & custom seek bar.

## 6. Motion & Audio
- Smooth scroll via **Lenis** synced with **GSAP + ScrollTrigger**.
- Motion tokens (`src/styles/tokens.css`): `--ease-out`, `--ease-snappy` (`cubic-bezier(0.16, 1, 0.3, 1)`), `--ease-spring` (`cubic-bezier(0.22, 1, 0.36, 1)`), `--ease-folder` (`cubic-bezier(0.2, 0.8, 0.2, 1)`), dan `--ease-curtain` (`cubic-bezier(0.83, 0, 0.17, 1)`).
- **Preloader Curtain (`Preloader.tsx`)**: Entrance `welcomeLoaderIn`, rAF-interpolated 0–100% progress (`stepPreloaderProgress` dengan clamp `dt` & ease-in-out envelope hingga aset & font siap), progress bar GPU `scaleX` tanpa React re-render per frame, `tabular-nums`, dan upward curtain sweep `700ms var(--ease-curtain)` yang tersinkronisasi dengan Hero reveal (`heroReady`).
- **ScrollTrigger Choreography (`HomePage.tsx`, `PortfolioSection.tsx`, `ProjectDetailPage.tsx`)**: Reveal satu arah (`once: true`, `clearProps: 'transform,opacity'`) pada `#About`, `.experience-section`, `.spotify-section`, `#Portofolio`, `#Contact`, serta halaman detail `/project/:slug`. `.about-portrait-stage` tetap tidak di-tween agar interaksi M1 tetap akurat; animasi `idleSpiderPeek` hanya aktif saat in-view & mode `idle`. Switch tab Portfolio memanggil `ScrollTrigger.refresh()`.
- **3D GlassFolder (`GlassFolder.tsx` + `effects.css`)**: One-shot scroll-in assembly (`data-entered="true"`), saku depan frosted transparan (`backdrop-filter: blur(5px) saturate(1.18)`), pointer 3D tilt + radial specular highlight di desktop, scroll-peek (`data-peek`) di mobile/touch, spring front-pocket hinge, dan fan-out preview sheets.
- **M6 Polish (`HeroSection`, `TopographicBg`, `ScrollProgressBar`, `ContactSection`, `App`)**: Cipher/packet-decode pada role Hero (`computeCipherText`), riak elevasi klik/tap ringan di `TopographicBg` (`sampleTopoRippleOffset`), scroll progress hairline `3px` berbasis GPU `scaleX` (`z-index: 300`), tombol 1-tap `Salin`/`Disalin` email (dengan kartu sosial horizontal penuh tanpa pemotongan handle), serta View Transitions API untuk perpindahan `/` ↔ `/project/:slug`.
- **Cursor Border Glow & Micro-Interactions**: `.border-glow-card::before` (via `useCursorGlow.ts`) pada `.exp-row`, `.project-card`, `.tech-tile`, dan `.detail-tech-chip`. Bottom-up fill wipe pada tombol utama/sekunder & aksi proyek, sliding spring pill pada Navbar & Portfolio tabs, card hover lift & diagonal shine sweep (`portfolioProjectShine`), modal lightbox enter + close spin, horizontal wipe pada contact social cards, dan `heartPop` pada tombol like komentar.
- **Micro-Parallax Desktop (`M3d`)**: Khusus viewport `>=768px` dan `prefers-reduced-motion: no-preference` — kontur `TopographicBg` bergeser `0.18x` `window.scrollY`, Hero memisahkan kedalaman `.hero-content` (`y: 0 -> 36`) dan `.hero-lanyard-stage` (`y: 0 -> -44`, hanya ke atas agar tali tetap menempel di tepi atas), serta gambar kartu proyek (`.project-card-media img`) memakai properti individual `scale: 1.1` dan `translate: 0 var(--media-parallax-y, 0%)` (`-3.5% -> 3.5%`). `.about-portrait-stage` tetap tidak tersentuh agar interaksi reveal M1 akurat.
- **Reduced Motion**: Seluruh animasi, ScrollTrigger reveal, scroll parallax, cursor glow, 3D tilt, dan `idleSpiderPeek` dinonaktifkan saat `prefers-reduced-motion: reduce`.
- Procedural **Web Audio API** SFX (`playClick`, `playHover`, `playTab`, `playFlip`, `playSuccess`) dengan toggle mute di Navbar + haptic ringan (`triggerHaptic`) di perangkat sentuh.

## 7. Architecture Rules
- Semantic BEM-style CSS (tanpa Tailwind).
- Seluruh konten personal/portofolio terpusat di `src/data/*.ts`.
- Seluruh persistensi (contact form, guestbook, likes, avatar) melalui `src/services/storageService.ts`.
