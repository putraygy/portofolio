export function triggerHaptic(durationMs = 10): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return false;
  }
  if (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  ) {
    return false;
  }
  const ms = Math.min(40, Math.max(1, Number.isFinite(durationMs) ? Math.round(durationMs) : 10));
  try {
    return navigator.vibrate(ms);
  } catch {
    return false;
  }
}
