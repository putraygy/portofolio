const SPOTIFY_URI_RE = /^spotify:(playlist|track|album|episode|show):[a-zA-Z0-9]+$/;
const SPOTIFY_PATH_RE = /^\/(?:embed\/)?(playlist|track|album|episode|show)\/([a-zA-Z0-9]+)/;

export function extractSpotifyUri(urlOrUri: string): string | null {
  const trimmed = urlOrUri.trim();
  if (!trimmed) return null;
  if (SPOTIFY_URI_RE.test(trimmed)) return trimmed;

  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname !== 'open.spotify.com') return null;
    const match = parsed.pathname.match(SPOTIFY_PATH_RE);
    if (!match) return null;
    return `spotify:${match[1]}:${match[2]}`;
  } catch {
    return null;
  }
}

export function formatDurationMs(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0:00';
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function clampProgressPercent(positionMs: number, durationMs: number): number {
  if (!Number.isFinite(positionMs) || !Number.isFinite(durationMs) || durationMs <= 0) {
    return 0;
  }
  return Math.min(100, Math.max(0, (positionMs / durationMs) * 100));
}

export function isPreviewDuration(durationMs: number): boolean {
  return Number.isFinite(durationMs) && durationMs > 0 && durationMs <= 31000;
}
