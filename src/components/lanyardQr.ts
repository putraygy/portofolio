import { create as createQrCode } from 'qrcode';
import { profile } from '../data/profile';

export interface LanyardQrTarget {
  url: string;
  handle: string;
}

export interface LanyardQrMatrix {
  size: number;
  isDark: (row: number, col: number) => boolean;
}

export function getLanyardQrTarget(): LanyardQrTarget {
  const instagram = profile.socials.find((social) => social.id === 'instagram');
  const target = instagram ?? profile.socials[0];
  return {
    url: target.url,
    handle: target.handle,
  };
}

export function createLanyardQrMatrix(value: string): LanyardQrMatrix {
  const qr = createQrCode(value, { errorCorrectionLevel: 'M' });
  const { modules } = qr;
  return {
    size: modules.size,
    isDark: (row: number, col: number) => Boolean(modules.get(row, col)),
  };
}
