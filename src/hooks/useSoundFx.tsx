import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

interface SoundContextValue {
  muted: boolean;
  toggleMute: () => void;
  playClick: () => void;
  playHover: () => void;
  playTab: () => void;
  playFlip: () => void;
  playSuccess: () => void;
}

const MUTE_KEY = 'portfolio_sfx_muted';

const SoundContext = createContext<SoundContextValue>({
  muted: false,
  toggleMute: () => {},
  playClick: () => {},
  playHover: () => {},
  playTab: () => {},
  playFlip: () => {},
  playSuccess: () => {},
});

type AudioCtxConstructor = typeof AudioContext;

export function SoundProvider({ children }: { children: ReactNode }) {
  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(MUTE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const ctxRef = useRef<AudioContext | null>(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  useEffect(() => {
    try {
      window.localStorage.setItem(MUTE_KEY, String(muted));
    } catch {
      // Ignore storage failures
    }
  }, [muted]);

  const getContext = useCallback((): AudioContext | null => {
    if (mutedRef.current) return null;
    try {
      if (!ctxRef.current) {
        const AudioCtor: AudioCtxConstructor | undefined =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: AudioCtxConstructor }).webkitAudioContext;
        if (!AudioCtor) return null;
        ctxRef.current = new AudioCtor();
      }
      if (ctxRef.current.state === 'suspended') {
        void ctxRef.current.resume();
      }
      return ctxRef.current;
    } catch {
      return null;
    }
  }, []);

  const playTone = useCallback(
    (
      frequency: number,
      endFrequency: number,
      duration: number,
      gainValue: number,
      type: OscillatorType = 'sine',
      delay = 0
    ) => {
      const ctx = getContext();
      if (!ctx) return;

      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(frequency, start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFrequency), start + duration);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(gainValue, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    },
    [getContext]
  );

  const playClick = useCallback(() => {
    playTone(520, 260, 0.08, 0.045, 'triangle');
  }, [playTone]);

  const playHover = useCallback(() => {
    playTone(680, 760, 0.05, 0.018, 'sine');
  }, [playTone]);

  const playTab = useCallback(() => {
    playTone(440, 620, 0.09, 0.036, 'sine');
  }, [playTone]);

  const playFlip = useCallback(() => {
    playTone(320, 540, 0.09, 0.028, 'triangle');
    playTone(540, 380, 0.07, 0.02, 'sine', 0.04);
  }, [playTone]);

  const playSuccess = useCallback(() => {
    playTone(523.25, 523.25, 0.12, 0.04, 'sine', 0);
    playTone(659.25, 659.25, 0.14, 0.04, 'sine', 0.08);
    playTone(783.99, 783.99, 0.2, 0.038, 'sine', 0.16);
  }, [playTone]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      mutedRef.current = next;
      if (!next) {
        // Gentle confirmation chime when unmuting
        playTone(480, 660, 0.1, 0.035, 'sine');
      }
      return next;
    });
  }, [playTone]);

  useEffect(() => {
    return () => {
      if (ctxRef.current) {
        void ctxRef.current.close();
        ctxRef.current = null;
      }
    };
  }, []);

  return (
    <SoundContext.Provider
      value={{ muted, toggleMute, playClick, playHover, playTab, playFlip, playSuccess }}
    >
      {children}
    </SoundContext.Provider>
  );
}

export function useSoundFx() {
  return useContext(SoundContext);
}
