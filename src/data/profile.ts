export interface SocialLink {
  id: 'github' | 'instagram' | 'tiktok';
  name: string;
  handle: string;
  url: string;
}

export const profile = {
  fullName: 'Dewa Putu Putra Adnyana',
  brand: 'Dewa.',
  brandShort: 'Dewa',
  lanyardInitials: 'PTR',
  lanyardRole: 'NETWORK & LINUX',
  lanyardSub: 'NETWORK • LINUX • CYBERSEC',
  lanyardOrg: 'TELKOM UNIVERSITY',
  lanyardOrgLogo: '/assets/logos/telkom-university.png',
  lanyardId: 'ID • PTR-2026-01',
  roles: [
    'Network & Linux Enthusiast',
    'Infrastructure & Self-Hosted',
    'Cybersecurity Learner',
  ],
  heroBio:
    'Mahasiswa Teknik Telekomunikasi di Telkom University yang fokus membangun, mengonfigurasi, dan mengamankan jaringan serta server Linux.',
  aboutGreeting: "Hi, I'm",
  aboutNameLines: ['Dewa Putu', 'Putra Adnyana'] as const,
  aboutLeadHighlight: 'Teknik Telekomunikasi',
  aboutRoleLine: 'Mahasiswa S1 Teknik Telekomunikasi, Telkom University',
  aboutParagraphs: [
    'Mahasiswa Teknik Telekomunikasi di Telkom University yang hobi ngulik jaringan, server Linux, dan cybersecurity. Dari bikin topologi routing & switching, setup web server, DNS, dan SSL/TLS sendiri, sampai bedah paket di Wireshark dan eksplorasi keamanan lewat Kali Linux.',
    'Buat saya, infrastruktur yang bagus itu stabil, aman dari celah, dan nggak bikin pusing saat dikelola.',
  ],
  location: 'Bandung, Indonesia',
  email: 'dewaputuputra1@gmail.com',
  year: 2026,
  portraitMain: '/assets/profile-nobg.png',
  portraitAlt: '/assets/ironman-suit.png',
  socials: [
    {
      id: 'github',
      name: 'GitHub',
      handle: '@putraygy',
      url: 'https://github.com/putraygy',
    },
    {
      id: 'instagram',
      name: 'Instagram',
      handle: '@putraadnyana000',
      url: 'https://www.instagram.com/putraadnyana000',
    },
    {
      id: 'tiktok',
      name: 'TikTok',
      handle: '@unknowacc327',
      url: 'https://www.tiktok.com/@unknowacc327',
    },
  ] as SocialLink[],
  spotify: {
    title: 'Beats for terminals, networks & late-night labs.',
    description:
      'Playlist andalan buat nemenin sesi ngulik topologi jaringan, konfigurasi server Linux, analisis paket Wireshark, hingga eksplorasi cybersecurity di terminal.',
    ctaLabel: 'Buka Playlist di Spotify',
    playlistUrl:
      'https://open.spotify.com/playlist/2dUv6rJnH6RJMyDW7K927e?si=U1jhqAogSy2EEyoWDkureQ',
    embedUrl:
      'https://open.spotify.com/embed/playlist/2dUv6rJnH6RJMyDW7K927e?utm_source=generator&theme=0',
  },
};
