import {
  Atom,
  Code2,
  FileCode2,
  GitBranch,
  Github,
  Globe,
  Lock,
  Network,
  Radar,
  Shield,
  Terminal,
  Workflow,
} from 'lucide-react';
import type { TechIconKey } from '../data/portfolio';

interface TechIconProps {
  name: TechIconKey;
  color: string;
  size?: number;
}

export function TechIcon({ name, color, size = 28 }: TechIconProps) {
  const props = { size, color, strokeWidth: 1.9 };
  switch (name) {
    case 'linux':
      return <Terminal {...props} />;
    case 'kali':
      return <Shield {...props} />;
    case 'dns-web':
      return <Globe {...props} />;
    case 'ssl':
      return <Lock {...props} />;
    case 'packet-tracer':
      return <Network {...props} />;
    case 'wireshark':
      return <Radar {...props} />;
    case 'mininet':
      return <Workflow {...props} />;
    case 'python':
      return <Code2 {...props} />;
    case 'react':
      return <Atom {...props} />;
    case 'typescript':
      return <FileCode2 {...props} />;
    case 'git':
      return <GitBranch {...props} />;
    case 'github':
      return <Github {...props} />;
  }
}
