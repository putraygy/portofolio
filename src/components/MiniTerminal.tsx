import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Terminal, X } from 'lucide-react';
import type { PortfolioTabKey } from '../sections/ExperienceSection';
import { useLanguage } from '../hooks/useLanguage';
import { useSoundFx } from '../hooks/useSoundFx';
import { triggerHaptic } from '../utils/haptics';
import {
  executeTerminalCommand,
  QUICK_COMMANDS,
  type TerminalLine,
} from '../utils/terminalCommands';

interface MiniTerminalProps {
  open: boolean;
  onClose: () => void;
  onNavigateSection: (sectionId: string) => void;
  onChangeTab: (tab: PortfolioTabKey) => void;
  onOpenProject: (slug: string) => void;
}

export function MiniTerminal({
  open,
  onClose,
  onNavigateSection,
  onChangeTab,
  onOpenProject,
}: MiniTerminalProps) {
  const { lang, copy } = useLanguage();
  const { playClick, playSuccess } = useSoundFx();
  const initialLines: TerminalLine[] = [
    { kind: 'accent', text: 'dewa@portofolio:~$' },
    { kind: 'out', text: copy.terminal.welcomeHint },
  ];
  const [lines, setLines] = useState<TerminalLine[]>(initialLines);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const logRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const isDesktop =
      window.matchMedia('(pointer: fine)').matches && window.innerWidth > 767;
    if (isDesktop) {
      inputRef.current?.focus();
    }

    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !logRef.current) return;
    logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [lines, open]);

  if (!open) return null;

  const copyEmail = async (email: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(email);
      }
    } catch {
      // Clipboard may be blocked in insecure or restricted contexts
    }
  };

  const runCommand = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;

    const result = executeTerminalCommand(trimmed, lang);
    setHistory((prev) => [trimmed, ...prev.slice(0, 19)]);
    setHistoryIndex(-1);
    setInput('');

    if (result.success) {
      playSuccess();
    } else {
      playClick();
    }
    triggerHaptic(10);

    if (result.action?.type === 'clear') {
      setLines(initialLines);
      return;
    }

    if (result.action?.type === 'close') {
      onClose();
      return;
    }

    setLines((prev) => [...prev, { kind: 'cmd', text: `$ ${trimmed}` }, ...result.lines]);

    const action = result.action;
    if (!action) return;

    if (action.type === 'navigate') {
      onNavigateSection(action.sectionId);
      onClose();
    } else if (action.type === 'tab') {
      onChangeTab(action.tab);
      onNavigateSection('Portofolio');
    } else if (action.type === 'project') {
      onOpenProject(action.slug);
      onClose();
    } else if (action.type === 'copy-email') {
      void copyEmail(action.email);
      onNavigateSection('Contact');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    runCommand(input);
  };

  const handleInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      if (history.length === 0) return;
      e.preventDefault();
      const next = Math.min(history.length - 1, historyIndex + 1);
      setHistoryIndex(next);
      setInput(history[next]);
    } else if (e.key === 'ArrowDown') {
      if (historyIndex < 0) return;
      e.preventDefault();
      const next = historyIndex - 1;
      setHistoryIndex(next);
      setInput(next < 0 ? '' : history[next]);
    }
  };

  return (
    <div
      className="mini-terminal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={copy.terminal.dialogAria}
      onClick={onClose}
    >
      <div className="mini-terminal-sheet" onClick={(e) => e.stopPropagation()}>
        <span className="mini-terminal-handle" aria-hidden="true" />

        <div className="mini-terminal-header">
          <div className="mini-terminal-title">
            <Terminal size={16} aria-hidden="true" />
            <span>dewa@portofolio</span>
          </div>
          <button
            type="button"
            className="mini-terminal-close"
            aria-label={copy.terminal.closeAria}
            onClick={() => {
              playClick();
              onClose();
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div ref={logRef} className="mini-terminal-log" data-lenis-prevent>
          {lines.map((line, idx) => (
            <div key={`${idx}-${line.kind}`} className={`mini-terminal-line is-${line.kind}`}>
              {line.text}
            </div>
          ))}
        </div>

        <div className="mini-terminal-chips" aria-label={copy.terminal.chipsAria}>
          {QUICK_COMMANDS.map((cmd) => (
            <button
              key={cmd}
              type="button"
              className="mini-terminal-chip"
              onClick={() => runCommand(cmd)}
            >
              {cmd}
            </button>
          ))}
        </div>

        <form className="mini-terminal-form" onSubmit={handleSubmit}>
          <span className="mini-terminal-prompt" aria-hidden="true">
            $
          </span>
          <input
            ref={inputRef}
            type="text"
            className="mini-terminal-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="help"
            aria-label={copy.terminal.inputAria}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
          />
          <button type="submit" className="mini-terminal-run">
            {copy.terminal.runBtn}
          </button>
        </form>
      </div>
    </div>
  );
}
