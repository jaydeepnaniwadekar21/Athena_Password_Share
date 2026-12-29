import { useCallback, useEffect, useRef, useState } from 'react';
import { GeneratorView } from './components/GeneratorView';
import { InspectorView } from './components/InspectorView';
import { SecurityGuideView } from './components/SecurityGuideView';
import { VaultWorkbench } from './components/VaultWorkbench';
import type { ActiveView, GeneratorHandoff, SessionLogEntry, WorkbenchMode } from './types/vault';

const NAV_ITEMS: { id: ActiveView; label: string }[] = [
  { id: 'workbench', label: 'Encrypt & Decrypt' },
  { id: 'generator', label: 'Generator' },
  { id: 'inspector', label: 'Verify & Inspect' },
  { id: 'guide', label: 'Security Guide' },
];

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('workbench');
  const [workbenchMode, setWorkbenchMode] = useState<WorkbenchMode>('encrypt');
  const [sessionLogs, setSessionLogs] = useState<SessionLogEntry[]>([]);
  const [clearSignal, setClearSignal] = useState(0);
  const [autoClearMinutes, setAutoClearMinutes] = useState(5);
  const [remainingIdleSeconds, setRemainingIdleSeconds] = useState<number | null>(null);
  const [handoff, setHandoff] = useState<GeneratorHandoff | null>(null);
  const lastActivityRef = useRef<number>(Date.now());

  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const saved = window.localStorage.getItem('aca-theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('aca-theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  const appendLog = useCallback((entry: Omit<SessionLogEntry, 'id' | 'timestamp'>) => {
    const timestamp = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const newEntry: SessionLogEntry = {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp,
    };
    setSessionLogs((prev) => [newEntry, ...prev].slice(0, 20));
  }, []);

  const recordActivity = useCallback(() => {
    lastActivityRef.current = Date.now();
  }, []);

  const triggerClearWorkspace = useCallback(
    (reason: 'manual' | 'timeout' = 'manual') => {
      setClearSignal((prev) => prev + 1);
      lastActivityRef.current = Date.now();
      appendLog({
        action: 'Cleared',
        reference: reason === 'timeout' ? 'Inactivity auto-wipe' : 'Manual workspace clear',
        detail: 'Sensitive fields and clipboard wiped',
        status: 'Completed',
      });
    },
    [appendLog]
  );

  // Inactivity auto-wipe countdown
  useEffect(() => {
    if (autoClearMinutes <= 0) {
      setRemainingIdleSeconds(null);
      return;
    }

    lastActivityRef.current = Date.now();
    const limitMs = autoClearMinutes * 60 * 1000;

    const timer = window.setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      const remaining = Math.max(0, Math.ceil((limitMs - elapsed) / 1000));
      setRemainingIdleSeconds(remaining);
      if (remaining === 0) {
        triggerClearWorkspace('timeout');
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [autoClearMinutes, triggerClearWorkspace]);

  const handleSendToEncrypt = useCallback((target: 'secret' | 'passphrase', value: string) => {
    setHandoff({ target, value, nonce: Date.now() });
    setWorkbenchMode('encrypt');
    setActiveView('workbench');
    lastActivityRef.current = Date.now();
  }, []);

  const handleConsumeHandoff = useCallback(() => {
    setHandoff(null);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100 transition-colors duration-200">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0B0F17]/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800/90">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveView('workbench')}
            className="text-base sm:text-[17px] font-bold tracking-tight text-slate-900 dark:text-slate-50 font-display whitespace-nowrap shrink-0 cursor-pointer"
          >
            Athena Cybercraft Aegis
          </button>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-[#1E3A5F] text-slate-900 dark:border-sky-400 dark:text-slate-50'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <button
            type="button"
            onClick={() => triggerClearWorkspace('manual')}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Clear Session
          </button>
        </div>

        {/* Mobile Nav Strip */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden flex items-center gap-4 px-4 sm:px-6 pb-2.5 overflow-x-auto border-t border-slate-100 dark:border-slate-800/60 pt-2"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`text-xs font-medium whitespace-nowrap shrink-0 pb-1 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#1E3A5F] text-slate-900 dark:border-sky-400 dark:text-slate-50'
                    : 'border-transparent text-slate-600 dark:text-slate-400'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {activeView === 'workbench' && (
          <VaultWorkbench
            mode={workbenchMode}
            onModeChange={setWorkbenchMode}
            sessionLogs={sessionLogs}
            onLog={appendLog}
            onClearLogs={() => setSessionLogs([])}
            autoClearMinutes={autoClearMinutes}
            onAutoClearChange={setAutoClearMinutes}
            clearSignal={clearSignal}
            isDark={isDark}
            onToggleTheme={() => setIsDark((prev) => !prev)}
            handoff={handoff}
            onConsumeHandoff={handleConsumeHandoff}
            onActivity={recordActivity}
            remainingIdleSeconds={remainingIdleSeconds}
          />
        )}

        {activeView === 'generator' && (
          <GeneratorView
            onSendToEncrypt={handleSendToEncrypt}
            onLog={appendLog}
            onActivity={recordActivity}
          />
        )}

        {activeView === 'inspector' && (
          <InspectorView onLog={appendLog} onActivity={recordActivity} />
        )}

        {activeView === 'guide' && <SecurityGuideView />}
      </main>

      {/* Quiet Institutional Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800/80 py-6 mt-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>Athena Cybercraft Aegis Pvt Ltd · Internal Security Utility</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveView('guide')}
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
            >
              Security Protocol
            </button>
            <button
              type="button"
              onClick={() => setIsDark((prev) => !prev)}
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
            >
              {isDark ? 'Light mode' : 'Dark mode'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
