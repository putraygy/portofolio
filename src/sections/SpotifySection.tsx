import { useEffect, useMemo, useRef, useState, type ChangeEvent, type CSSProperties } from 'react';
import { ExternalLink, Pause, Play } from 'lucide-react';
import { profile } from '../data/profile';
import { useSoundFx } from '../hooks/useSoundFx';
import {
  clampProgressPercent,
  extractSpotifyUri,
  formatDurationMs,
  isPreviewDuration,
} from '../utils/spotifyEmbed';

const SPOTIFY_IFRAME_API_SRC = 'https://open.spotify.com/embed/iframe-api/v1';
const SPOTIFY_IFRAME_ALLOW =
  'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
const SPOTIFY_EMBED_HEIGHT = 352;
const SPOTIFY_EMBED_TITLE = 'Spotify Network & Linux Lab Playlist';

interface SpotifyPlaybackUpdateEvent {
  data: {
    playingURI?: string;
    isPaused: boolean;
    isBuffering: boolean;
    duration: number;
    position: number;
  };
}

interface SpotifyEmbedController {
  togglePlay: () => void;
  seek: (seconds: number) => void;
  addListener: (
    event: 'ready' | 'playback_update',
    listener: (e: SpotifyPlaybackUpdateEvent) => void
  ) => void;
  destroy: () => void;
}

interface SpotifyIFrameAPI {
  createController: (
    element: HTMLElement,
    options: { width: string; height: number; uri: string; theme: 'dark' | 'light' },
    callback: (controller: SpotifyEmbedController) => void
  ) => void;
}

declare global {
  interface Window {
    onSpotifyIframeApiReady?: (api: SpotifyIFrameAPI) => void;
  }
}

interface PlaybackState {
  position: number;
  duration: number;
  isPaused: boolean;
  isBuffering: boolean;
}

const INITIAL_PLAYBACK: PlaybackState = {
  position: 0,
  duration: 0,
  isPaused: true,
  isBuffering: false,
};

let cachedSpotifyApi: SpotifyIFrameAPI | null = null;
let spotifyApiPromise: Promise<SpotifyIFrameAPI> | null = null;

function loadSpotifyIframeApi(timeoutMs = 8000): Promise<SpotifyIFrameAPI> {
  if (cachedSpotifyApi) return Promise.resolve(cachedSpotifyApi);
  if (spotifyApiPromise) return spotifyApiPromise;

  spotifyApiPromise = new Promise<SpotifyIFrameAPI>((resolve, reject) => {
    let settled = false;
    const prevCallback = window.onSpotifyIframeApiReady;

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      spotifyApiPromise = null;
      reject(new Error('Spotify IFrame API load timeout'));
    }, timeoutMs);

    window.onSpotifyIframeApiReady = (api: SpotifyIFrameAPI) => {
      cachedSpotifyApi = api;
      prevCallback?.(api);
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(api);
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${SPOTIFY_IFRAME_API_SRC}"]`
    );
    if (existingScript) {
      existingScript.addEventListener(
        'error',
        () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          spotifyApiPromise = null;
          reject(new Error('Spotify IFrame API script failed to load'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = SPOTIFY_IFRAME_API_SRC;
    script.async = true;
    script.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      spotifyApiPromise = null;
      reject(new Error('Spotify IFrame API script failed to load'));
    };
    document.body.appendChild(script);
  });

  return spotifyApiPromise;
}

export function SpotifySection() {
  const { playHover } = useSoundFx();
  const spotifyUri = useMemo(
    () =>
      extractSpotifyUri(profile.spotify.embedUrl) ??
      extractSpotifyUri(profile.spotify.playlistUrl),
    []
  );

  const [embedMode, setEmbedMode] = useState<'api' | 'fallback'>(() =>
    spotifyUri ? 'api' : 'fallback'
  );
  const [isControllerReady, setIsControllerReady] = useState(false);
  const [playback, setPlayback] = useState<PlaybackState>(INITIAL_PLAYBACK);

  const hostRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<SpotifyEmbedController | null>(null);

  useEffect(() => {
    if (embedMode !== 'api' || !spotifyUri || !hostRef.current) return;

    const host = hostRef.current;
    let cancelled = false;

    setIsControllerReady(false);
    setPlayback(INITIAL_PLAYBACK);

    void loadSpotifyIframeApi()
      .then((api) => {
        if (cancelled || !hostRef.current) return;

        // Isolate Spotify's DOM replacement on an imperative child so React stays safe under StrictMode.
        const mountNode = document.createElement('div');
        host.replaceChildren(mountNode);

        api.createController(
          mountNode,
          {
            width: '100%',
            height: SPOTIFY_EMBED_HEIGHT,
            uri: spotifyUri,
            theme: 'dark',
          },
          (controller) => {
            if (cancelled) {
              try {
                controller.destroy();
              } catch {
                // Ignore destroy failures during StrictMode double-mount cleanup
              }
              return;
            }

            controllerRef.current = controller;

            const iframe = host.querySelector('iframe');
            if (iframe) {
              iframe.setAttribute('title', SPOTIFY_EMBED_TITLE);
              iframe.setAttribute('allow', SPOTIFY_IFRAME_ALLOW);
              iframe.setAttribute('allowfullscreen', '');
              iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
            }

            controller.addListener('ready', () => {
              if (!cancelled) setIsControllerReady(true);
            });

            controller.addListener('playback_update', (event) => {
              if (cancelled || !event?.data) return;
              setPlayback({
                position: Number.isFinite(event.data.position) ? event.data.position : 0,
                duration: Number.isFinite(event.data.duration) ? event.data.duration : 0,
                isPaused: Boolean(event.data.isPaused),
                isBuffering: Boolean(event.data.isBuffering),
              });
            });
          }
        );
      })
      .catch(() => {
        if (!cancelled) {
          setEmbedMode('fallback');
        }
      });

    return () => {
      cancelled = true;
      if (controllerRef.current) {
        try {
          controllerRef.current.destroy();
        } catch {
          // Ignore destroy failures on unmount
        }
        controllerRef.current = null;
      }
      host.replaceChildren();
    };
  }, [embedMode, spotifyUri]);

  const hasDuration = playback.duration > 0;
  const maxSeconds = hasDuration ? Math.max(1, Math.floor(playback.duration / 1000)) : 0;
  const currentSeconds = hasDuration
    ? Math.min(maxSeconds, Math.max(0, Math.floor(playback.position / 1000)))
    : 0;
  const progressPct = clampProgressPercent(playback.position, playback.duration);
  const sliderStyle = { '--progress-pct': `${progressPct}%` } as CSSProperties;

  const handleTogglePlay = () => {
    controllerRef.current?.togglePlay();
  };

  const handleSeek = (e: ChangeEvent<HTMLInputElement>) => {
    const nextSeconds = Number(e.target.value);
    if (!Number.isFinite(nextSeconds)) return;
    setPlayback((prev) => ({ ...prev, position: nextSeconds * 1000 }));
    controllerRef.current?.seek(nextSeconds);
  };

  const audioNote = isPreviewDuration(playback.duration)
    ? 'Pratinjau 30 detik. Login Spotify di browser dan izinkan third-party cookies untuk durasi penuh.'
    : embedMode === 'fallback'
      ? 'Jika audio tidak terdengar, izinkan third-party cookies untuk open.spotify.com atau buka playlist di Spotify.'
      : null;

  return (
    <section className="spotify-section" aria-label="Playlist Spotify">
      <div className="section-inner">
        <div className="spotify-card">
          <div className="spotify-copy">
            <h2 className="spotify-title">{profile.spotify.title}</h2>
            <p className="spotify-desc">{profile.spotify.description}</p>
            <a
              href={profile.spotify.playlistUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary"
              onMouseEnter={playHover}
            >
              {profile.spotify.ctaLabel}
              <ExternalLink size={15} />
            </a>
          </div>

          <div className="spotify-player-stack">
            <div className="spotify-embed-wrap">
              {embedMode === 'api' ? (
                <div ref={hostRef} className="spotify-embed-host" />
              ) : (
                <iframe
                  title={SPOTIFY_EMBED_TITLE}
                  src={profile.spotify.embedUrl}
                  width="100%"
                  height={SPOTIFY_EMBED_HEIGHT}
                  allow={SPOTIFY_IFRAME_ALLOW}
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              )}
            </div>

            {embedMode === 'api' && (
              <div className="spotify-duration-bar">
                <button
                  type="button"
                  className="spotify-play-btn"
                  aria-label={playback.isPaused ? 'Putar musik' : 'Jeda musik'}
                  disabled={!isControllerReady}
                  onClick={handleTogglePlay}
                >
                  {playback.isPaused ? <Play size={14} /> : <Pause size={14} />}
                </button>
                <span className="spotify-time">{formatDurationMs(playback.position)}</span>
                <input
                  type="range"
                  className="spotify-duration-slider"
                  min={0}
                  max={maxSeconds}
                  value={currentSeconds}
                  disabled={!hasDuration}
                  aria-label="Durasi lagu"
                  style={sliderStyle}
                  onChange={handleSeek}
                />
                <span className="spotify-time spotify-time--total">
                  {formatDurationMs(playback.duration)}
                </span>
              </div>
            )}

            {audioNote && <p className="spotify-audio-note">{audioNote}</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
