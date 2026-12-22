export type LogoSurface = 'light' | 'dark' | 'bleed';

export interface TimelineEntry {
  id: string;
  institution: string;
  role: string;
  period: string;
  description?: string;
  logo: string;
  logoSurface: LogoSurface;
}

export const educationList: TimelineEntry[] = [
  {
    id: 'edu-1',
    institution: 'Telkom University',
    role: 'S1 · Teknik Telekomunikasi',
    period: '2024 – Sekarang',
    logo: '/assets/logos/telkom-university.png',
    logoSurface: 'light',
  },
  {
    id: 'edu-2',
    institution: 'SMK N 3 Singaraja',
    role: 'SMK · Teknik Komputer dan Jaringan',
    period: 'Alumni',
    logo: '/assets/logos/smkn3-singaraja.jpg',
    logoSurface: 'light',
  },
];

export const experienceList: TimelineEntry[] = [
  {
    id: 'exp-1',
    institution: 'Adaptive Network Laboratory, Telkom University',
    role: 'Practicum Assistant',
    period: '2026',
    description: 'Asisten praktikum jaringan',
    logo: '/assets/logos/adaptive-network-lab.png',
    logoSurface: 'dark',
  },
  {
    id: 'exp-2',
    institution: 'Martech Hackathon',
    role: 'Participant',
    period: '2026',
    description: 'Pengembangan solusi tim (WhatsApp Business Agent)',
    logo: '/assets/logos/martech-hackathon.png',
    logoSurface: 'bleed',
  },
  {
    id: 'exp-3',
    institution: 'PT Telkom Indonesia',
    role: 'Magang / PKL',
    period: 'PKL',
    description: 'Client-side & Asisten NOC',
    logo: '/assets/logos/telkom-indonesia.png',
    logoSurface: 'light',
  },
];
