import { useMemo, useState } from 'react';
import { ArrowRight, Check, Copy, RefreshCw } from 'lucide-react';
import {
  estimatePassphraseEntropy,
  generateDicewarePassphrase,
  generateRandomPassword,
  getWordListSize,
  type PassphraseOptions,
  type PasswordOptions,
} from '../lib/passwordTools';
import type { SessionLogEntry } from '../types/vault';
import { EntropyBar } from './EntropyBar';

interface GeneratorViewProps {
  onSendToEncrypt: (target: 'secret' | 'passphrase', value: string) => void;
  onLog: (entry: Omit<SessionLogEntry, 'id' | 'timestamp'>) => void;
  onActivity: () => void;
}

export function GeneratorView({ onSendToEncrypt, onLog, onActivity }: GeneratorViewProps) {
  const [kind, setKind] = useState<'password' | 'passphrase'>('password');

  const [passwordOpts, setPasswordOpts] = useState<PasswordOptions>({
    length: 24,
    uppercase: true,
    lowercase: true,
    digits: true,
    symbols: true,
    excludeAmbiguous: true,
  });

  const [phraseOpts, setPhraseOpts] = useState<PassphraseOptions>({
    words: 5,
    separator: '-',
    capitalize: true,
    includeNumber: true,
  });

  const [value, setValue] = useState<string>(() =>
    generateRandomPassword({
      length: 24,
      uppercase: true,
      lowercase: true,
      digits: true,
      symbols: true,
      excludeAmbiguous: true,
    })
  );

  const [batch, setBatch] = useState<string[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const entropy = useMemo(() => {
    if (kind === 'passphrase') {
      const wordBits = Math.log2(getWordListSize());
      const numBits = phraseOpts.includeNumber ? Math.log2(90) : 0;
      const exactBits = Math.round(phraseOpts.words * wordBits + numBits);
      const base = estimatePassphraseEntropy(value);
      return {
        ...base,
        bits: exactBits,
        level:
          exactBits < 40
            ? 'Weak'
            : exactBits < 56
              ? 'Fair'
              : exactBits < 72
                ? 'Strong'
                : 'Very Strong',
        label:
          exactBits < 40
            ? 'Increase word count'
            : exactBits < 56
              ? 'Acceptable for short-term sharing'
              : exactBits < 72
                ? 'Strong for internal credentials'
                : 'Very strong for root & prod secrets',
        suggestions:
          phraseOpts.words < 5
            ? ['Use 5 or more random words for stronger offline resistance.']
            : [],
      } as const;
    }
    return estimatePassphraseEntropy(value);
  }, [kind, phraseOpts.includeNumber, phraseOpts.words, value]);

  function regenerate(nextKind = kind, nextPwd = passwordOpts, nextPhrase = phraseOpts) {
    onActivity();
    const generated =
      nextKind === 'password'
        ? generateRandomPassword(nextPwd)
        : generateDicewarePassphrase(nextPhrase);
    setValue(generated);
    setBatch([]);
    onLog({
      action: 'Generated',
      reference: nextKind === 'password' ? 'Random password' : 'Diceware passphrase',
      detail:
        nextKind === 'password'
          ? `${nextPwd.length} characters`
          : `${nextPhrase.words} words`,
      status: 'Completed',
    });
  }

  function handleGenerateBatch() {
    onActivity();
    const items = Array.from({ length: 5 }, () =>
      kind === 'password'
        ? generateRandomPassword(passwordOpts)
        : generateDicewarePassphrase(phraseOpts)
    );
    setBatch(items);
  }

  async function copy(text: string, id: string) {
    onActivity();
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1600);
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <div className="space-y-8">
      <div className="space-y-2 max-w-2xl">
        <h1 className="text-[clamp(1.75rem,3vw,2.35rem)] font-bold tracking-tight text-slate-900 dark:text-slate-50 leading-tight text-balance">
          Password & Passphrase Generator
        </h1>
        <p className="text-[15px] text-slate-600 dark:text-slate-400 leading-relaxed">
          Generate unbiased random passwords and memorable multi-word passphrases using your browser&apos;s cryptographic random number generator.
        </p>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400 pt-0.5">
          <span>crypto.getRandomValues</span>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
          <span>Rejection sampling</span>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
          <span>{getWordListSize()}-word Diceware list</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Generator Output */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-7 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div
              role="tablist"
              className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80"
            >
              <button
                role="tab"
                type="button"
                aria-selected={kind === 'password'}
                onClick={() => {
                  setKind('password');
                  regenerate('password', passwordOpts, phraseOpts);
                }}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  kind === 'password'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                Random Password
              </button>
              <button
                role="tab"
                type="button"
                aria-selected={kind === 'passphrase'}
                onClick={() => {
                  setKind('passphrase');
                  regenerate('passphrase', passwordOpts, phraseOpts);
                }}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  kind === 'passphrase'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                Passphrase
              </button>
            </div>

            <button
              type="button"
              onClick={() => regenerate()}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A5F] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Regenerate</span>
            </button>
          </div>

          <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="font-mono text-lg sm:text-xl font-medium tracking-wide text-slate-900 dark:text-slate-50 break-all select-all leading-relaxed">
              {value}
            </div>
          </div>

          <EntropyBar report={entropy} />

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => void copy(value, 'main')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedId === 'main' ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copy Value</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                onSendToEncrypt(kind === 'password' ? 'secret' : 'passphrase', value)
              }
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>
                Use as {kind === 'password' ? 'Password to share' : 'Secret Key'}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Options Panel */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-7 space-y-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            Generation Parameters
          </h2>

          {kind === 'password' ? (
            <div className="space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="pwd-length" className="font-medium text-slate-700 dark:text-slate-300">
                    Length
                  </label>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {passwordOpts.length} characters
                  </span>
                </div>
                <input
                  id="pwd-length"
                  type="range"
                  min={10}
                  max={64}
                  value={passwordOpts.length}
                  onChange={(e) => {
                    const next = { ...passwordOpts, length: Number(e.target.value) };
                    setPasswordOpts(next);
                    setValue(generateRandomPassword(next));
                  }}
                  className="w-full accent-[#1E3A5F] dark:accent-sky-500 cursor-pointer"
                />
              </div>

              <div className="space-y-2.5 text-sm">
                {(
                  [
                    { key: 'uppercase', label: 'Uppercase letters (A–Z)' },
                    { key: 'lowercase', label: 'Lowercase letters (a–z)' },
                    { key: 'digits', label: 'Digits (0–9)' },
                    { key: 'symbols', label: 'Symbols (!@#$%^&*)' },
                    { key: 'excludeAmbiguous', label: 'Exclude look-alike chars (I, l, 1, O, 0)' },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center gap-3 text-slate-700 dark:text-slate-300 cursor-pointer select-none"
                  >
                    <input
                      type="checkbox"
                      checked={passwordOpts[item.key]}
                      onChange={(e) => {
                        const next = { ...passwordOpts, [item.key]: e.target.checked };
                        if (!next.uppercase && !next.lowercase && !next.digits && !next.symbols) {
                          return;
                        }
                        setPasswordOpts(next);
                        setValue(generateRandomPassword(next));
                      }}
                      className="rounded border-slate-300 dark:border-slate-600 accent-[#1E3A5F] dark:accent-sky-500 w-4 h-4"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="phrase-words" className="font-medium text-slate-700 dark:text-slate-300">
                    Word count
                  </label>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {phraseOpts.words} words
                  </span>
                </div>
                <input
                  id="phrase-words"
                  type="range"
                  min={4}
                  max={8}
                  value={phraseOpts.words}
                  onChange={(e) => {
                    const next = { ...phraseOpts, words: Number(e.target.value) };
                    setPhraseOpts(next);
                    setValue(generateDicewarePassphrase(next));
                  }}
                  className="w-full accent-[#1E3A5F] dark:accent-sky-500 cursor-pointer"
                />
              </div>

              <div className="space-y-2">
                <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Word separator
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {(
                    [
                      { value: '-', label: 'Hyphen' },
                      { value: '.', label: 'Dot' },
                      { value: '_', label: 'Underscore' },
                      { value: ' ', label: 'Space' },
                    ] as const
                  ).map((sep) => (
                    <button
                      key={sep.label}
                      type="button"
                      onClick={() => {
                        const next = { ...phraseOpts, separator: sep.value };
                        setPhraseOpts(next);
                        setValue(generateDicewarePassphrase(next));
                      }}
                      className={`px-2 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        phraseOpts.separator === sep.value
                          ? 'border-[#1E3A5F] bg-[#1E3A5F]/5 text-[#1E3A5F] dark:border-sky-500 dark:bg-sky-500/10 dark:text-sky-300'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      {sep.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 text-sm">
                <label className="flex items-center gap-3 text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={phraseOpts.capitalize}
                    onChange={(e) => {
                      const next = { ...phraseOpts, capitalize: e.target.checked };
                      setPhraseOpts(next);
                      setValue(generateDicewarePassphrase(next));
                    }}
                    className="rounded border-slate-300 dark:border-slate-600 accent-[#1E3A5F] dark:accent-sky-500 w-4 h-4"
                  />
                  <span>Capitalize each word</span>
                </label>
                <label className="flex items-center gap-3 text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={phraseOpts.includeNumber}
                    onChange={(e) => {
                      const next = { ...phraseOpts, includeNumber: e.target.checked };
                      setPhraseOpts(next);
                      setValue(generateDicewarePassphrase(next));
                    }}
                    className="rounded border-slate-300 dark:border-slate-600 accent-[#1E3A5F] dark:accent-sky-500 w-4 h-4"
                  />
                  <span>Append a random 2-digit number</span>
                </label>
              </div>
            </div>
          )}

          <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
            <button
              type="button"
              onClick={handleGenerateBatch}
              className="w-full px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Generate 5 candidates for rotation
            </button>
          </div>
        </div>
      </div>

      {/* Batch List */}
      {batch.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Candidate Batch
            </h2>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {batch.map((candidate, index) => (
              <li
                key={`${index}-${candidate}`}
                className="flex items-center justify-between gap-4 px-6 py-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
              >
                <span className="font-mono text-sm text-slate-900 dark:text-slate-100 break-all">
                  {candidate}
                </span>
                <button
                  type="button"
                  onClick={() => void copy(candidate, `batch-${index}`)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E3A5F] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedId === `batch-${index}` ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
