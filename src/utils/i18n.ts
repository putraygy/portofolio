export type Lang = 'id' | 'en';

export interface EducationTranslation {
  role: string;
  period: string;
}

export interface ExperienceTranslation {
  role: string;
  period: string;
  description: string;
}

export interface ProjectTranslation {
  category: string;
  shortSummary: string;
  fullDescription: string;
  features: string[];
}

export interface UiCopy {
  preloader: {
    loadingAria: string;
    progressAria: string;
    status: (progress: number) => string;
  };
  nav: {
    mainAria: string;
    home: string;
    about: string;
    portfolio: string;
    contact: string;
    terminalAria: string;
    terminalTitle: string;
    muteAria: string;
    unmuteAria: string;
    menuAria: string;
    langToggleAria: string;
    mobileCta: string;
  };
  hero: {
    roles: string[];
    bio: string;
    primaryCta: string;
    secondaryCta: string;
    lanyardHint: string;
    lanyardAria: string;
  };
  about: {
    heading: string;
    greeting: string;
    leadHighlight: string;
    paragraphs: string[];
    primaryCta: string;
    secondaryCta: string;
    portraitAria: string;
    tapHint: string;
  };
  experience: {
    sectionAria: string;
    educationTitle: string;
    experienceTitle: string;
    projectsFolder: string;
    certificatesFolder: string;
    openFolderAria: (label: string, count: number) => string;
  };
  spotify: {
    sectionAria: string;
    title: string;
    description: string;
    ctaLabel: string;
    playAria: string;
    pauseAria: string;
    seekAria: string;
    previewNote: string;
    fallbackNote: string;
  };
  portfolio: {
    heading: string;
    tablistAria: string;
    tabs: {
      projects: string;
      certificates: string;
      tech: string;
    };
    techListAria: string;
    closeTechDetailAria: string;
    visitSite: string;
    viewProject: string;
    emptyCertificates: string;
    closeLightboxAria: string;
  };
  detail: {
    backBtn: string;
    notFoundTitle: string;
    notFoundDesc: string;
    featuresHeading: string;
    techHeading: string;
    liveDemo: string;
    liveDemoSoon: string;
    sourceCode: string;
    sourceCodeSoon: string;
    privateBadge: string;
  };
  contact: {
    heading: string;
    formTitle: string;
    nameLabel: string;
    emailLabel: string;
    messageLabel: string;
    emailPlaceholder: string;
    sendBtn: string;
    sendingBtn: string;
    sentSupabase: string;
    sentLocal: string;
    sendError: string;
    copyEmailAria: string;
    copyLabel: string;
    copiedLabel: string;
    guestbookTitle: string;
    commentLabel: string;
    avatarLabel: string;
    avatarReady: string;
    removeAvatarAria: string;
    avatarTooLarge: string;
    sendCommentBtn: string;
    commentAdded: string;
    commentError: string;
    likeError: string;
    likeAria: (author: string) => string;
    loadingComments: string;
    loadCommentsError: string;
    retryBtn: string;
    emptyComments: string;
    moreComments: (remaining: number) => string;
  };
  footer: {
    desc: string;
    navHeading: string;
    connectHeading: string;
    backToTop: string;
  };
  terminal: {
    dialogAria: string;
    closeAria: string;
    chipsAria: string;
    inputAria: string;
    runBtn: string;
    welcomeHint: string;
  };
}

export const EDUCATION_EN: Record<string, EducationTranslation> = {
  'edu-1': {
    role: 'B.Eng. · Telecommunications Engineering',
    period: '2024 – Present',
  },
  'edu-2': {
    role: 'Vocational High School · Computer & Network Engineering',
    period: 'Alumni',
  },
};

export const EXPERIENCE_EN: Record<string, ExperienceTranslation> = {
  'exp-1': {
    role: 'Practicum Assistant',
    period: '2026',
    description: 'Networking practicum assistant',
  },
  'exp-2': {
    role: 'Participant',
    period: '2026',
    description: 'Team solution development (WhatsApp Business Agent)',
  },
  'exp-3': {
    role: 'Internship',
    period: 'Intern',
    description: 'Client-side & NOC Assistant',
  },
};

export const PROJECTS_EN: Record<string, ProjectTranslation> = {
  suryakas: {
    category: 'Internal App',
    shortSummary:
      'Internal full-stack accounting workspace for financial bookkeeping, fiscal period management, and role-based access control (OWNER & ACCOUNTANT) with automated database backups.',
    fullDescription:
      'SuryaKas is an internal accounting web application built for structured financial operations. It includes role-based authentication, localized Indonesian form validation, 12-period fiscal year management, login rate limiting via Vercel Firewall, and automated PostgreSQL database backups to Google Drive using GitHub Actions and rclone.',
    features: [
      'Role-Based Access Control (OWNER & ACCOUNTANT)',
      'Vercel Firewall sign-in rate limiting (20 req/60s per IP)',
      'Automated DB backup pipeline (GitHub Actions + rclone to Google Drive)',
      'Responsive mobile UI with drawer navigation and localized form validation',
    ],
  },
  'ud-surya-grafika-company-profile': {
    category: 'Web Development',
    shortSummary:
      'Static company profile website for offset, riso, color copy, and screen printing in Kaliuntu, Singaraja with service catalog, opening hours, and direct WhatsApp contact.',
    fullDescription:
      'Built and deployed a static company profile website for UD. Surya Grafika on Netlify. The site presents offset, riso, color copy, and screen printing services in Kaliuntu, Singaraja with address, operating hours, service catalog, and direct WhatsApp chat buttons in a lightweight responsive layout.',
    features: [
      'Business profile with core services, Kaliuntu address, and opening hours (Monday–Saturday, 08:00–16:30 WITA).',
      'Structured catalog of printing and screen-printing services and products.',
      'Direct WhatsApp chat buttons accessible from the hero, navbar, and floating button.',
      'Lightweight responsive layout deployed statically on Netlify.',
    ],
  },
};

export const UI_COPY: Record<Lang, UiCopy> = {
  id: {
    preloader: {
      loadingAria: 'Memuat portofolio',
      progressAria: 'Progres pemuatan portofolio',
      status: (p) => `Memuat... ${p}%`,
    },
    nav: {
      mainAria: 'Navigasi utama',
      home: 'Home',
      about: 'About',
      portfolio: 'Portfolio',
      contact: 'Contact',
      terminalAria: 'Buka terminal interaktif',
      terminalTitle: 'Terminal (Ctrl+K)',
      muteAria: 'Matikan suara',
      unmuteAria: 'Aktifkan suara',
      menuAria: 'Buka menu navigasi',
      langToggleAria: 'Ganti bahasa ke Inggris',
      mobileCta: 'Hubungi Saya',
    },
    hero: {
      roles: [
        'Network & Linux Enthusiast',
        'Infrastructure & Self-Hosted',
        'Cybersecurity Learner',
      ],
      bio: 'Mahasiswa Teknik Telekomunikasi di Telkom University yang fokus membangun, mengonfigurasi, dan mengamankan jaringan serta server Linux.',
      primaryCta: 'Lihat Projek',
      secondaryCta: 'Hubungi Saya',
      lanyardHint: 'Geser atau tap kartu',
      lanyardAria: 'Kartu identitas 3D interaktif yang bisa ditarik, diayunkan, dan diklik untuk dibalik',
    },
    about: {
      heading: 'About Me',
      greeting: "Hi, I'm",
      leadHighlight: 'Teknik Telekomunikasi',
      paragraphs: [
        'Mahasiswa Teknik Telekomunikasi di Telkom University yang hobi ngulik jaringan, server Linux, dan cybersecurity. Dari bikin topologi routing & switching, setup web server, DNS, dan SSL/TLS sendiri, sampai bedah paket di Wireshark dan eksplorasi keamanan lewat Kali Linux.',
        'Buat saya, infrastruktur yang bagus itu stabil, aman dari celah, dan nggak bikin pusing saat dikelola.',
      ],
      primaryCta: 'Hubungi Saya',
      secondaryCta: 'Lihat Projek',
      portraitAria: 'Potret interaktif Dewa Putu Putra Adnyana dengan efek reveal armor Iron Man Mark 85',
      tapHint: 'Tap foto',
    },
    experience: {
      sectionAria: 'Pendidikan, Pengalaman, dan Arsip',
      educationTitle: 'Education',
      experienceTitle: 'Experience',
      projectsFolder: 'Projects',
      certificatesFolder: 'Certificates',
      openFolderAria: (label, count) => `Buka ${label} (${count})`,
    },
    spotify: {
      sectionAria: 'Playlist Spotify',
      title: 'Beats for terminals, networks & late-night labs.',
      description:
        'Playlist andalan buat nemenin sesi ngulik topologi jaringan, konfigurasi server Linux, analisis paket Wireshark, hingga eksplorasi cybersecurity di terminal.',
      ctaLabel: 'Buka Playlist di Spotify',
      playAria: 'Putar musik',
      pauseAria: 'Jeda musik',
      seekAria: 'Durasi lagu',
      previewNote:
        'Pratinjau 30 detik. Login Spotify di browser dan izinkan third-party cookies untuk durasi penuh.',
      fallbackNote:
        'Jika audio tidak terdengar, izinkan third-party cookies untuk open.spotify.com atau buka playlist di Spotify.',
    },
    portfolio: {
      heading: 'Portfolio',
      tablistAria: 'Kategori portofolio',
      tabs: {
        projects: 'Projects',
        certificates: 'Certificates',
        tech: 'Tech Stack',
      },
      techListAria: 'Teknologi yang digunakan',
      closeTechDetailAria: 'Tutup detail teknologi',
      visitSite: 'Kunjungi situs',
      viewProject: 'Lihat proyek',
      emptyCertificates: 'Belum ada sertifikat.',
      closeLightboxAria: 'Tutup pratinjau',
    },
    detail: {
      backBtn: 'Kembali ke Portofolio',
      notFoundTitle: 'Proyek tidak ditemukan',
      notFoundDesc: 'Tautan proyek yang kamu buka tidak tersedia. Silakan kembali ke daftar portofolio.',
      featuresHeading: 'Fitur Utama',
      techHeading: 'Teknologi yang Digunakan',
      liveDemo: 'Live Demo',
      liveDemoSoon: 'Live Demo (Menyusul)',
      sourceCode: 'Source Code',
      sourceCodeSoon: 'Source Code (Menyusul)',
      privateBadge: 'Private',
    },
    contact: {
      heading: 'Hubungi Saya',
      formTitle: 'Kirim Pesan',
      nameLabel: 'Nama',
      emailLabel: 'Email',
      messageLabel: 'Pesan',
      emailPlaceholder: 'nama@email.com',
      sendBtn: 'Kirim Pesan',
      sendingBtn: 'Mengirim...',
      sentSupabase: 'Pesan berhasil dikirim.',
      sentLocal: 'Pesan tersimpan di browser ini.',
      sendError: 'Gagal mengirim pesan.',
      copyEmailAria: 'Salin alamat email',
      copyLabel: 'Salin',
      copiedLabel: 'Disalin',
      guestbookTitle: 'Komentar',
      commentLabel: 'Komentar',
      avatarLabel: 'Foto Profil (maks 5 MB)',
      avatarReady: 'Siap',
      removeAvatarAria: 'Hapus foto profil',
      avatarTooLarge: 'Ukuran foto maksimal 5 MB.',
      sendCommentBtn: 'Kirim Komentar',
      commentAdded: 'Komentar ditambahkan.',
      commentError: 'Gagal menambahkan komentar.',
      likeError: 'Gagal memperbarui suka komentar.',
      likeAria: (author) => `Sukai komentar dari ${author}`,
      loadingComments: 'Memuat komentar...',
      loadCommentsError: 'Gagal memuat komentar.',
      retryBtn: 'Muat ulang',
      emptyComments: 'Belum ada komentar.',
      moreComments: (remaining) => `Lihat komentar lainnya (${remaining} tersisa)`,
    },
    footer: {
      desc: 'Mahasiswa S1 Teknik Telekomunikasi, Telkom University, Bandung.',
      navHeading: 'Navigasi',
      connectHeading: 'Terhubung',
      backToTop: 'Kembali ke Atas',
    },
    terminal: {
      dialogAria: 'Terminal interaktif',
      closeAria: 'Tutup terminal',
      chipsAria: 'Perintah cepat',
      inputAria: 'Perintah terminal',
      runBtn: 'Jalankan',
      welcomeHint: 'Ketik "help" atau tap perintah di bawah.',
    },
  },
  en: {
    preloader: {
      loadingAria: 'Loading portfolio',
      progressAria: 'Portfolio loading progress',
      status: (p) => `Loading... ${p}%`,
    },
    nav: {
      mainAria: 'Main navigation',
      home: 'Home',
      about: 'About',
      portfolio: 'Portfolio',
      contact: 'Contact',
      terminalAria: 'Open interactive terminal',
      terminalTitle: 'Terminal (Ctrl+K)',
      muteAria: 'Mute sound',
      unmuteAria: 'Enable sound',
      menuAria: 'Toggle navigation menu',
      langToggleAria: 'Switch language to Indonesian',
      mobileCta: 'Contact Me',
    },
    hero: {
      roles: [
        'Network & Linux Enthusiast',
        'Infrastructure & Self-Hosted',
        'Cybersecurity Learner',
      ],
      bio: 'Telecommunications Engineering student at Telkom University focused on building, configuring, and securing networks and Linux servers.',
      primaryCta: 'View Projects',
      secondaryCta: 'Contact Me',
      lanyardHint: 'Drag or tap card',
      lanyardAria: 'Interactive 3D ID card that can be dragged, swung, and clicked to flip',
    },
    about: {
      heading: 'About Me',
      greeting: "Hi, I'm",
      leadHighlight: 'Telecommunications Engineering',
      paragraphs: [
        'Telecommunications Engineering student at Telkom University who enjoys working on networks, Linux servers, and cybersecurity. From building routing & switching topologies and self-hosting web, DNS, and SSL/TLS services, to inspecting packets in Wireshark and exploring security with Kali Linux.',
        'Good infrastructure should be stable, secure, and straightforward to manage.',
      ],
      primaryCta: 'Contact Me',
      secondaryCta: 'View Projects',
      portraitAria: 'Interactive portrait of Dewa Putu Putra Adnyana with Iron Man Mark 85 armor reveal',
      tapHint: 'Tap photo',
    },
    experience: {
      sectionAria: 'Education, Experience, and Archive',
      educationTitle: 'Education',
      experienceTitle: 'Experience',
      projectsFolder: 'Projects',
      certificatesFolder: 'Certificates',
      openFolderAria: (label, count) => `Open ${label} (${count})`,
    },
    spotify: {
      sectionAria: 'Spotify Playlist',
      title: 'Beats for terminals, networks & late-night labs.',
      description:
        'Go-to playlist for networking labs, Linux server configuration, Wireshark packet analysis, and late-night terminal sessions.',
      ctaLabel: 'Open Playlist on Spotify',
      playAria: 'Play music',
      pauseAria: 'Pause music',
      seekAria: 'Track position',
      previewNote:
        '30-second preview. Sign in to Spotify in your browser and allow third-party cookies for full tracks.',
      fallbackNote:
        'If audio is silent, allow third-party cookies for open.spotify.com or open the playlist on Spotify.',
    },
    portfolio: {
      heading: 'Portfolio',
      tablistAria: 'Portfolio categories',
      tabs: {
        projects: 'Projects',
        certificates: 'Certificates',
        tech: 'Tech Stack',
      },
      techListAria: 'Technologies used',
      closeTechDetailAria: 'Close technology details',
      visitSite: 'Visit site',
      viewProject: 'View project',
      emptyCertificates: 'No certificates yet.',
      closeLightboxAria: 'Close preview',
    },
    detail: {
      backBtn: 'Back to Portfolio',
      notFoundTitle: 'Project not found',
      notFoundDesc: 'The project link you opened is unavailable. Please return to the portfolio list.',
      featuresHeading: 'Key Features',
      techHeading: 'Technologies Used',
      liveDemo: 'Live Demo',
      liveDemoSoon: 'Live Demo (Soon)',
      sourceCode: 'Source Code',
      sourceCodeSoon: 'Source Code (Soon)',
      privateBadge: 'Private',
    },
    contact: {
      heading: 'Contact Me',
      formTitle: 'Send a Message',
      nameLabel: 'Name',
      emailLabel: 'Email',
      messageLabel: 'Message',
      emailPlaceholder: 'name@email.com',
      sendBtn: 'Send Message',
      sendingBtn: 'Sending...',
      sentSupabase: 'Message sent.',
      sentLocal: 'Message saved in this browser.',
      sendError: 'Failed to send message.',
      copyEmailAria: 'Copy email address',
      copyLabel: 'Copy',
      copiedLabel: 'Copied',
      guestbookTitle: 'Guestbook',
      commentLabel: 'Comment',
      avatarLabel: 'Profile Photo (max 5 MB)',
      avatarReady: 'Ready',
      removeAvatarAria: 'Remove profile photo',
      avatarTooLarge: 'Maximum photo size is 5 MB.',
      sendCommentBtn: 'Post Comment',
      commentAdded: 'Comment posted.',
      commentError: 'Failed to post comment.',
      likeError: 'Failed to update comment like.',
      likeAria: (author) => `Like comment from ${author}`,
      loadingComments: 'Loading comments...',
      loadCommentsError: 'Failed to load comments.',
      retryBtn: 'Retry',
      emptyComments: 'No comments yet.',
      moreComments: (remaining) => `Load more comments (${remaining} left)`,
    },
    footer: {
      desc: 'B.Eng. Telecommunications Engineering student, Telkom University, Bandung.',
      navHeading: 'Navigation',
      connectHeading: 'Connect',
      backToTop: 'Back to Top',
    },
    terminal: {
      dialogAria: 'Interactive terminal',
      closeAria: 'Close terminal',
      chipsAria: 'Quick commands',
      inputAria: 'Terminal command',
      runBtn: 'Run',
      welcomeHint: 'Type "help" or tap a command below.',
    },
  },
};

export function formatRelativeTime(isoString: string, lang: Lang): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoString).getTime()) / 1000));
  if (lang === 'en') {
    if (diffSec < 60) return 'Just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHour = Math.floor(diffMin / 60);
    if (diffHour < 24) return `${diffHour}h ago`;
    const diffDay = Math.floor(diffHour / 24);
    if (diffDay < 30) return `${diffDay}d ago`;
    const diffMonth = Math.floor(diffDay / 30);
    return `${diffMonth}mo ago`;
  }
  if (diffSec < 60) return 'Baru saja';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return `${diffDay} hari lalu`;
  const diffMonth = Math.floor(diffDay / 30);
  return `${diffMonth} bulan lalu`;
}
