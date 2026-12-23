import { experienceList } from '../data/experience';
import { certificates, projects, techStack } from '../data/portfolio';
import { profile } from '../data/profile';
import type { PortfolioTabKey } from '../sections/ExperienceSection';

export interface TerminalLine {
  kind: 'cmd' | 'out' | 'accent' | 'error';
  text: string;
}

export type TerminalAction =
  | { type: 'navigate'; sectionId: string }
  | { type: 'tab'; tab: PortfolioTabKey }
  | { type: 'project'; slug: string }
  | { type: 'copy-email'; email: string }
  | { type: 'clear' }
  | { type: 'close' };

export interface TerminalResult {
  lines: TerminalLine[];
  action?: TerminalAction;
  success?: boolean;
}

export const QUICK_COMMANDS = [
  'whoami',
  'neofetch',
  'ls projects',
  'certs',
  'ping',
  'contact',
  'sudo hire-me',
] as const;

export function executeTerminalCommand(rawInput: string): TerminalResult {
  const trimmed = rawInput.trim();
  const cmd = trimmed.toLowerCase().replace(/\s+/g, ' ');

  if (!cmd) {
    return { lines: [] };
  }

  if (cmd === 'clear') {
    return { lines: [], action: { type: 'clear' } };
  }

  if (cmd === 'exit' || cmd === 'quit') {
    return { lines: [], action: { type: 'close' } };
  }

  if (cmd === 'help') {
    return {
      lines: [
        { kind: 'accent', text: 'Perintah tersedia:' },
        { kind: 'out', text: '  whoami           Profil singkat' },
        { kind: 'out', text: '  neofetch         Ringkasan sistem & skill' },
        { kind: 'out', text: '  ls projects      Daftar proyek' },
        { kind: 'out', text: '  open <slug>      Buka detail proyek' },
        { kind: 'out', text: '  certs            Daftar sertifikat' },
        { kind: 'out', text: '  stack            Daftar teknologi' },
        { kind: 'out', text: '  ping             Cek koneksi dewaputu.my.id' },
        { kind: 'out', text: '  contact          Salin email & buka kontak' },
        { kind: 'out', text: '  cd <section>     home | about | portfolio | contact' },
        { kind: 'out', text: '  spotify          Buka playlist Spotify' },
        { kind: 'out', text: '  sudo hire-me     Kirim pesan kolaborasi' },
        { kind: 'out', text: '  clear | exit     Bersihkan layar / tutup' },
      ],
    };
  }

  if (cmd === 'whoami') {
    return {
      lines: [
        { kind: 'accent', text: profile.fullName },
        { kind: 'out', text: profile.aboutRoleLine },
        { kind: 'out', text: `Lokasi: ${profile.location}` },
        { kind: 'out', text: `Fokus: ${profile.roles.join(', ')}` },
      ],
    };
  }

  if (cmd === 'neofetch') {
    const latestExp = experienceList[0];
    return {
      lines: [
        { kind: 'accent', text: 'dewa@telkom-univ' },
        { kind: 'out', text: '----------------' },
        { kind: 'out', text: `Host    : www.dewaputu.my.id` },
        { kind: 'out', text: `Role    : ${profile.lanyardRole}` },
        { kind: 'out', text: `Kampus  : Telkom University (${profile.location})` },
        { kind: 'out', text: `Aktif   : ${latestExp ? latestExp.role : 'Network & Linux'}` },
        { kind: 'out', text: `Proyek  : ${projects.length} | Certs: ${certificates.length} | Stack: ${techStack.length}` },
        { kind: 'out', text: `Email   : ${profile.email}` },
      ],
      success: true,
    };
  }

  if (cmd === 'ls' || cmd === 'ls projects' || cmd === 'projects') {
    const listLines: TerminalLine[] = projects.map((p) => ({
      kind: 'out',
      text: `  ${p.slug} (${p.year}) ${p.category}`,
    }));
    return {
      lines: [
        { kind: 'accent', text: `Projects (${projects.length}):` },
        ...listLines,
        { kind: 'out', text: 'Ketik "open project" untuk membuka detail.' },
      ],
      action: { type: 'tab', tab: 'projects' },
    };
  }

  if (cmd === 'open project' || cmd.startsWith('open ')) {
    const query = cmd === 'open project' ? '' : cmd.slice(5).trim();
    const target = query
      ? projects.find(
          (p) => p.slug.toLowerCase() === query || p.title.toLowerCase().includes(query)
        )
      : projects[0];
    if (!target) {
      return {
        lines: [{ kind: 'error', text: `Proyek "${query}" tidak ditemukan.` }],
      };
    }
    return {
      lines: [{ kind: 'accent', text: `Membuka ${target.title}...` }],
      action: { type: 'project', slug: target.slug },
      success: true,
    };
  }

  if (cmd === 'certs' || cmd === 'cat certs' || cmd === 'certificates') {
    return {
      lines: [
        { kind: 'accent', text: `Certificates (${certificates.length}):` },
        ...certificates.map((c) => ({
          kind: 'out' as const,
          text: `  [${c.year ?? '-'}] ${c.title} (${c.issuer})`,
        })),
      ],
      action: { type: 'tab', tab: 'certificates' },
    };
  }

  if (cmd === 'stack' || cmd === 'skills' || cmd === 'ls stack') {
    return {
      lines: [
        { kind: 'accent', text: `Tech Stack (${techStack.length}):` },
        { kind: 'out', text: `  ${techStack.map((t) => t.name).join(', ')}` },
      ],
      action: { type: 'tab', tab: 'tech' },
    };
  }

  if (cmd === 'ping' || cmd.startsWith('ping ')) {
    const host = cmd === 'ping' ? 'dewaputu.my.id' : trimmed.slice(5).trim();
    return {
      lines: [
        { kind: 'out', text: `PING ${host}: 56 data bytes` },
        { kind: 'out', text: `64 bytes from ${host}: icmp_seq=0 ttl=57` },
        { kind: 'accent', text: `Simulasi lokal selesai. Domain aktif: www.dewaputu.my.id` },
      ],
      success: true,
    };
  }

  if (cmd === 'contact' || cmd === 'email') {
    return {
      lines: [
        { kind: 'accent', text: `Email: ${profile.email}` },
        { kind: 'out', text: 'Menyalin email dan membuka bagian Contact.' },
      ],
      action: { type: 'copy-email', email: profile.email },
      success: true,
    };
  }

  if (cmd === 'spotify') {
    return {
      lines: [
        { kind: 'accent', text: profile.spotify.title },
        { kind: 'out', text: profile.spotify.playlistUrl },
      ],
    };
  }

  if (cmd === 'sudo hire-me') {
    return {
      lines: [
        { kind: 'accent', text: 'Akses disetujui. Siap berdiskusi proyek jaringan, Linux, atau web.' },
        { kind: 'out', text: `Membuka formulir Contact (${profile.email}).` },
      ],
      action: { type: 'navigate', sectionId: 'Contact' },
      success: true,
    };
  }

  if (cmd.startsWith('cd ')) {
    const dest = cmd.slice(3).trim().replace(/^#/, '');
    const map: Record<string, string> = {
      home: 'Home',
      '~': 'Home',
      '/': 'Home',
      about: 'About',
      portfolio: 'Portofolio',
      portofolio: 'Portofolio',
      contact: 'Contact',
    };
    const sectionId = map[dest];
    if (!sectionId) {
      return {
        lines: [{ kind: 'error', text: `cd: ${dest}: tidak ada bagian tersebut.` }],
      };
    }
    return {
      lines: [{ kind: 'out', text: `Berpindah ke #${sectionId}` }],
      action: { type: 'navigate', sectionId },
    };
  }

  return {
    lines: [
      { kind: 'error', text: `Perintah tidak dikenali: ${trimmed}` },
      { kind: 'out', text: 'Ketik "help" atau tap salah satu tombol perintah.' },
    ],
  };
}
