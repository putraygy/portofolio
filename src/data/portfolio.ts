export type TechIconKey =
  | 'linux'
  | 'kali'
  | 'dns-web'
  | 'ssl'
  | 'packet-tracer'
  | 'wireshark'
  | 'mininet'
  | 'python'
  | 'react'
  | 'typescript'
  | 'git'
  | 'github'
  | 'nextjs'
  | 'tailwind'
  | 'prisma'
  | 'supabase'
  | 'vercel'
  | 'github-actions';

export interface ProjectItem {
  slug: string;
  title: string;
  category: string;
  year: string;
  isPrivate?: boolean;
  shortSummary: string;
  fullDescription: string;
  features: string[];
  techStack: TechIconKey[];
  image: string;
  liveUrl: string;
  repoUrl: string;
}

export interface CertificateItem {
  id: string;
  title: string;
  issuer: string;
  year?: string;
  credentialId?: string;
  image: string;
}

export interface AchievementItem {
  id: string;
  title: string;
  event: string;
  rank: string;
  year: string;
  description: string;
  image: string;
}

export interface TechStackItem {
  key: TechIconKey;
  name: string;
  category: string;
  color: string;
  usageId: string;
  usageEn: string;
}

export const projects: ProjectItem[] = [
  {
    slug: 'suryakas',
    title: 'SuryaKas',
    category: 'Internal App',
    year: '2026',
    isPrivate: true,
    shortSummary:
      'Full-stack accounting workspace internal untuk pencatatan keuangan, manajemen periode fiskal, dan kontrol akses berbasis role (OWNER & AKUNTAN) dengan sistem backup database otomatis.',
    fullDescription:
      'SuryaKas adalah aplikasi web akuntansi internal yang dibangun untuk mendukung operasional pencatatan keuangan secara aman dan terstruktur. Dilengkapi autentikasi berbasis role, validasi form berbahasa Indonesia, pengelolaan tahun fiskal (12 periode), rate limiting login melalui Vercel Firewall, serta otomasi backup database PostgreSQL ke Google Drive menggunakan GitHub Actions dan rclone.',
    features: [
      'Role-Based Access Control (OWNER & AKUNTAN)',
      'Vercel Firewall sign-in rate limiting (20 req/60s per IP)',
      'Automated DB backup pipeline (GitHub Actions + rclone ke Google Drive)',
      'Responsive mobile UI dengan drawer navigation dan validasi form lokal',
    ],
    techStack: ['nextjs', 'typescript', 'tailwind', 'prisma', 'supabase', 'vercel', 'github-actions'],
    image: '/assets/project-suryakas.png',
    liveUrl: '',
    repoUrl: '',
  },
  {
    slug: 'ud-surya-grafika-company-profile',
    title: 'UD. Surya Grafika: Company Profile Website',
    category: 'Web Development',
    year: '2025',
    shortSummary:
      'Website company profile statis untuk percetakan offset, riso, fotocopy warna, dan sablon di Kaliuntu, Singaraja dengan katalog layanan, jam operasional, dan kontak WhatsApp langsung.',
    fullDescription:
      'Membangun dan men-deploy website company profile statis untuk UD. Surya Grafika di Netlify. Situs ini menyajikan layanan percetakan offset, riso, fotocopy warna, dan sablon di Kaliuntu, Singaraja lengkap dengan alamat, jam operasional, daftar layanan & produk, serta tombol chat WhatsApp langsung dalam tata letak responsif yang ringan.',
    features: [
      'Profil usaha dengan informasi layanan utama, alamat Kaliuntu, dan jam operasional (Senin–Sabtu, 08.00–16.30 WITA).',
      'Katalog terstruktur untuk daftar layanan dan produk percetakan serta sablon.',
      'Tombol akses cepat ke chat WhatsApp langsung dari hero, navbar, dan tombol mengambang.',
      'Tata letak responsif dan ringan yang di-deploy secara statis di Netlify.',
    ],
    techStack: ['react', 'typescript', 'git', 'github'],
    image: '/assets/project-surya-grafika.png',
    liveUrl: 'https://suryagrafika.netlify.app/',
    repoUrl: '#',
  },
];

export const certificates: CertificateItem[] = [
  {
    id: 'cert-huawei-overview-of-ai',
    title: 'Overview of AI',
    issuer: 'Huawei ICT Academy',
    year: '2026',
    credentialId: 'ICT20261116114697',
    image: '/assets/certificates/huawei-overview-of-ai.jpg',
  },
  {
    id: 'cert-cisco-ccna-itn',
    title: 'CCNA: Introduction to Networks',
    issuer: 'Cisco Networking Academy',
    year: '2026',
    credentialId: 'a01a40e9-c2c5-41e0-b060-665188eaf0f8',
    image: '/assets/certificates/cisco-ccna-itn.jpg',
  },
  {
    id: 'cert-mikrotik-mtcna',
    title: 'MikroTik Certified Network Associate (MTCNA)',
    issuer: 'MikroTik',
    year: '2023',
    credentialId: '2312NA0274',
    image: '/assets/certificates/mikrotik-mtcna.jpg',
  },
];

export const achievements: AchievementItem[] = [];

export const techStack: TechStackItem[] = [
  {
    key: 'linux',
    name: 'Linux (Ubuntu)',
    category: 'OS / Server',
    color: '#e95420',
    usageId: 'Administrasi server, konfigurasi layanan jaringan, manajemen permission, dan setup self-hosted di terminal.',
    usageEn: 'Server administration, network service configuration, permission management, and self-hosted setups via terminal.',
  },
  {
    key: 'kali',
    name: 'Kali Linux',
    category: 'Cybersecurity',
    color: '#38bdf8',
    usageId: 'Eksplorasi keamanan jaringan, pengujian dasar di lingkungan lab lokal, dan latihan reconnaissance.',
    usageEn: 'Network security exploration, basic testing in isolated lab environments, and reconnaissance practice.',
  },
  {
    key: 'dns-web',
    name: 'Web Server & DNS',
    category: 'Infrastructure',
    color: '#10b981',
    usageId: 'Setup web server dan pengelolaan record DNS domain kustom hingga routing HTTPS produksi.',
    usageEn: 'Web server setup and custom domain DNS record management through production HTTPS routing.',
  },
  {
    key: 'ssl',
    name: 'SSL/TLS',
    category: 'Security',
    color: '#22c55e',
    usageId: 'Konfigurasi enkripsi HTTPS dan verifikasi sertifikat TLS untuk mengamankan trafik layanan web.',
    usageEn: 'HTTPS encryption setup and TLS certificate verification to secure web service traffic.',
  },
  {
    key: 'packet-tracer',
    name: 'Cisco Packet Tracer',
    category: 'Networking',
    color: '#049fd9',
    usageId: 'Simulasi topologi routing, switching, subnetting, dan materi praktikum CCNA di kampus.',
    usageEn: 'Routing, switching, and subnetting topology simulations supporting CCNA lab coursework.',
  },
  {
    key: 'wireshark',
    name: 'Wireshark',
    category: 'Packet Analysis',
    color: '#60a5fa',
    usageId: 'Bedah paket trafik jaringan, inspeksi header protokol, dan troubleshooting konektivitas.',
    usageEn: 'Packet-level traffic inspection, protocol header analysis, and connectivity troubleshooting.',
  },
  {
    key: 'mininet',
    name: 'Mininet',
    category: 'SDN Emulation',
    color: '#818cf8',
    usageId: 'Emulasi topologi jaringan virtual untuk eksperimen dan praktikum jaringan di Telkom University.',
    usageEn: 'Virtual network topology emulation for coursework and networking lab experiments at Telkom University.',
  },
  {
    key: 'python',
    name: 'Python',
    category: 'Scripting',
    color: '#3776ab',
    usageId: 'Scripting otomasi tugas ringan, pengolahan data, dan pendukung eksperimen jaringan.',
    usageEn: 'Lightweight automation scripting, data processing, and networking lab support scripts.',
  },
  {
    key: 'react',
    name: 'React',
    category: 'Frontend',
    color: '#61dafb',
    usageId: 'Membangun antarmuka web interaktif seperti portofolio ini dan company profile UD. Surya Grafika.',
    usageEn: 'Building interactive web interfaces such as this portfolio and the UD. Surya Grafika site.',
  },
  {
    key: 'typescript',
    name: 'TypeScript',
    category: 'Language',
    color: '#3178c6',
    usageId: 'Pengetikan ketat untuk menjaga kode frontend, state, dan integrasi API tetap aman dan rapi.',
    usageEn: 'Strict typing to keep frontend code, state, and API integrations clean and reliable.',
  },
  {
    key: 'git',
    name: 'Git',
    category: 'VCS',
    color: '#f05032',
    usageId: 'Kontrol versi kode harian, pengelolaan branch, dan pencatatan riwayat perubahan proyek.',
    usageEn: 'Daily source version control, branch management, and clean change history across projects.',
  },
  {
    key: 'github',
    name: 'GitHub',
    category: 'Platform',
    color: '#f0f0ff',
    usageId: 'Penyimpanan repositori proyek dan alur auto-deploy ke Vercel dari branch utama.',
    usageEn: 'Repository hosting and automated Vercel deployment pipeline from the main branch.',
  },
  {
    key: 'nextjs',
    name: 'Next.js',
    category: 'Full-Stack',
    color: '#f0f0ff',
    usageId: 'Membangun aplikasi web full-stack internal SuryaKas dengan App Router dan server-side rendering.',
    usageEn: 'Building the internal SuryaKas full-stack web app with App Router and server-side rendering.',
  },
  {
    key: 'tailwind',
    name: 'Tailwind CSS',
    category: 'Styling',
    color: '#38bdf8',
    usageId: 'Menyusun antarmuka responsif dan drawer navigation mobile di aplikasi internal SuryaKas.',
    usageEn: 'Building responsive layouts and mobile drawer navigation in the internal SuryaKas app.',
  },
  {
    key: 'prisma',
    name: 'Prisma',
    category: 'ORM',
    color: '#818cf8',
    usageId: 'Mengelola skema, migrasi, dan query PostgreSQL secara type-safe di aplikasi akuntansi internal.',
    usageEn: 'Managing PostgreSQL schemas, migrations, and type-safe queries in the internal accounting app.',
  },
  {
    key: 'supabase',
    name: 'Supabase',
    category: 'Backend / DB',
    color: '#10b981',
    usageId: 'Database PostgreSQL, Storage, dan RLS untuk portofolio ini serta backend database SuryaKas.',
    usageEn: 'PostgreSQL database, Storage, and RLS for this portfolio and the SuryaKas backend database.',
  },
  {
    key: 'vercel',
    name: 'Vercel',
    category: 'Deployment',
    color: '#f0f0ff',
    usageId: 'Hosting produksi, auto-deploy dari GitHub, dan rate limiting login melalui Vercel Firewall.',
    usageEn: 'Production hosting, GitHub auto-deploys, and sign-in rate limiting via Vercel Firewall.',
  },
  {
    key: 'github-actions',
    name: 'GitHub Actions',
    category: 'CI / Automation',
    color: '#60a5fa',
    usageId: 'Menjalankan pipeline backup otomatis database PostgreSQL ke Google Drive menggunakan rclone.',
    usageEn: 'Running automated PostgreSQL database backup pipelines to Google Drive via rclone.',
  },
];

export const techMap: Record<TechIconKey, TechStackItem> = techStack.reduce(
  (acc, item) => {
    acc[item.key] = item;
    return acc;
  },
  {} as Record<TechIconKey, TechStackItem>
);
