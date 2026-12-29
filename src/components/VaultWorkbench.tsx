import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileKey2,
  KeyRound,
  Lock,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import {
  decryptSecret,
  encryptSecret,
  KDF_PROFILES,
  parseEnvelope,
  type DecryptResult,
  type EncryptResult,
  type KdfProfileId,
  type ParsedEnvelope,
} from '../lib/crypto';
import {
  estimatePassphraseEntropy,
  generateDicewarePassphrase,
  generateRandomPassword,
} from '../lib/passwordTools';
import type { GeneratorHandoff, SessionLogEntry, WorkbenchMode } from '../types/vault';
import { EntropyBar } from './EntropyBar';

interface VaultWorkbenchProps {
  mode: WorkbenchMode;
  onModeChange: (mode: WorkbenchMode) => void;
  sessionLogs: SessionLogEntry[];
  onLog: (entry: Omit<SessionLogEntry, 'id' | 'timestamp'>) => void;
  onClearLogs: () => void;
  autoClearMinutes: number;
  onAutoClearChange: (minutes: number) => void;
  clearSignal: number;
  isDark: boolean;
  onToggleTheme: () => void;
  handoff: GeneratorHandoff | null;
  onConsumeHandoff: () => void;
  onActivity: () => void;
  remainingIdleSeconds: number | null;
}

type OutputTab = 'message' | 'token' | 'json';

export function VaultWorkbench({
  mode,
  onModeChange,
  sessionLogs,
  onLog,
  onClearLogs,
  autoClearMinutes,
  onAutoClearChange,
  clearSignal,
  isDark,
  onToggleTheme,
  handoff,
  onConsumeHandoff,
  onActivity,
  remainingIdleSeconds,
}: VaultWorkbenchProps) {
  // Encrypt state
  const [encSecretKey, setEncSecretKey] = useState('');
  const [showEncSecretKey, setShowEncSecretKey] = useState(false);
  const [passwordToShare, setPasswordToShare] = useState('');
  const [showPasswordToShare, setShowPasswordToShare] = useState(false);
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [encSecretKeyConfirm, setEncSecretKeyConfirm] = useState('');
  const [requireConfirm, setRequireConfirm] = useState(false);
  const [label, setLabel] = useState('');
  const [note, setNote] = useState('');
  const [kdfProfile, setKdfProfile] = useState<KdfProfileId>('standard');
  const [isEncrypting, setIsEncrypting] = useState(false);
  const [encError, setEncError] = useState<string | null>(null);
  const [encryptResult, setEncryptResult] = useState<EncryptResult | null>(null);
  const [outputTab, setOutputTab] = useState<OutputTab>('message');

  // Decrypt state
  const [decSecretKey, setDecSecretKey] = useState('');
  const [showDecSecretKey, setShowDecSecretKey] = useState(false);
  const [decInput, setDecInput] = useState('');
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [decError, setDecError] = useState<string | null>(null);
  const [decryptResult, setDecryptResult] = useState<DecryptResult | null>(null);
  const [revealDecrypted, setRevealDecrypted] = useState(false);
  const [isDragActive, setIsDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Copy & clipboard auto-wipe feedback
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [clipboardTimer, setClipboardTimer] = useState<number | null>(null);
  const clipboardIntervalRef = useRef<number | null>(null);
  const copyResetRef = useRef<number | null>(null);

  const keyStrength = useMemo(
    () => estimatePassphraseEntropy(encSecretKey),
    [encSecretKey]
  );

  // Live non-secret preview while user pastes encrypted code/message/file
  const livePreview = useMemo<{ envelope: ParsedEnvelope | null; error: string | null }>(() => {
    if (!decInput.trim()) return { envelope: null, error: null };
    try {
      return { envelope: parseEnvelope(decInput), error: null };
    } catch (err) {
      return {
        envelope: null,
        error: err instanceof Error ? err.message : 'Unrecognized encrypted format.',
      };
    }
  }, [decInput]);

  useEffect(() => {
    if (clearSignal === 0) return;
    setEncSecretKey('');
    setShowEncSecretKey(false);
    setPasswordToShare('');
    setShowPasswordToShare(false);
    setEncSecretKeyConfirm('');
    setLabel('');
    setNote('');
    setEncError(null);
    setEncryptResult(null);
    setDecSecretKey('');
    setShowDecSecretKey(false);
    setDecInput('');
    setDecError(null);
    setDecryptResult(null);
    setRevealDecrypted(false);
    void clearClipboardNow(false);
  }, [clearSignal]);

  // Apply handoff from Generator view
  useEffect(() => {
    if (!handoff) return;
    onModeChange('encrypt');
    if (handoff.target === 'secret') {
      setPasswordToShare(handoff.value);
      setShowPasswordToShare(true);
    } else {
      setEncSecretKey(handoff.value);
      setEncSecretKeyConfirm(handoff.value);
      setShowEncSecretKey(true);
    }
    setEncError(null);
    onConsumeHandoff();
  }, [handoff, onConsumeHandoff, onModeChange]);

  useEffect(() => {
    return () => {
      if (clipboardIntervalRef.current) window.clearInterval(clipboardIntervalRef.current);
      if (copyResetRef.current) window.clearTimeout(copyResetRef.current);
    };
  }, []);

  function markCopied(key: string) {
    setCopiedKey(key);
    if (copyResetRef.current) window.clearTimeout(copyResetRef.current);
    copyResetRef.current = window.setTimeout(() => setCopiedKey(null), 1800);
  }

  async function clearClipboardNow(showFeedback = true) {
    if (clipboardIntervalRef.current) {
      window.clearInterval(clipboardIntervalRef.current);
      clipboardIntervalRef.current = null;
    }
    setClipboardTimer(null);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText('');
      }
    } catch {
      // Browser may block background clipboard clearing if tab loses focus
    }
    if (showFeedback) markCopied('clipboard-cleared');
  }

  async function copySensitive(text: string, key: string, autoClearSeconds = 30) {
    onActivity();
    try {
      await navigator.clipboard.writeText(text);
      markCopied(key);
      if (autoClearSeconds > 0) {
        if (clipboardIntervalRef.current) window.clearInterval(clipboardIntervalRef.current);
        setClipboardTimer(autoClearSeconds);
        clipboardIntervalRef.current = window.setInterval(() => {
          setClipboardTimer((prev) => {
            if (prev === null || prev <= 1) {
              void clearClipboardNow(false);
              return null;
            }
            return prev - 1;
          });
        }, 1000);
      }
    } catch {
      setEncError('Clipboard permission denied. Select the text and copy manually.');
    }
  }

  async function copyText(text: string, key: string) {
    onActivity();
    try {
      await navigator.clipboard.writeText(text);
      markCopied(key);
    } catch {
      // Ignore silently if blocked
    }
  }

  function handleSuggestSecretKey() {
    onActivity();
    const generated = generateDicewarePassphrase({
      words: 5,
      separator: '-',
      capitalize: true,
      includeNumber: true,
    });
    setEncSecretKey(generated);
    setEncSecretKeyConfirm(generated);
    setShowEncSecretKey(true);
    setEncError(null);
  }

  function handleGeneratePasswordToShare() {
    onActivity();
    const generated = generateRandomPassword({
      length: 20,
      uppercase: true,
      lowercase: true,
      digits: true,
      symbols: true,
      excludeAmbiguous: true,
    });
    setPasswordToShare(generated);
    setShowPasswordToShare(true);
    setEncError(null);
  }

  async function handleEncrypt(e: React.FormEvent) {
    e.preventDefault();
    onActivity();
    setEncError(null);

    if (!encSecretKey) {
      setEncError('Please enter Step 1: Secret Key to lock this password.');
      return;
    }
    if (!passwordToShare) {
      setEncError('Please enter Step 2: Password you want to share.');
      return;
    }
    if (requireConfirm && encSecretKey !== encSecretKeyConfirm) {
      setEncError('Your Secret Key confirmation does not match.');
      return;
    }

    setIsEncrypting(true);
    try {
      const result = await encryptSecret({
        secret: passwordToShare,
        note: note.trim() || undefined,
        passphrase: encSecretKey,
        label: label.trim() || undefined,
        profile: kdfProfile,
      });
      setEncryptResult(result);
      setOutputTab('message');
      onLog({
        action: 'Encrypted',
        reference: result.label || 'Shared password',
        detail: `${KDF_PROFILES[kdfProfile].label} · ${result.iterations.toLocaleString()} iterations`,
        status: 'Completed',
      });
    } catch (err) {
      setEncError(err instanceof Error ? err.message : 'Could not lock the password.');
    } finally {
      setIsEncrypting(false);
    }
  }

  async function handleDecrypt(e: React.FormEvent) {
    e.preventDefault();
    onActivity();
    setDecError(null);
    setDecryptResult(null);
    setRevealDecrypted(false);

    if (!decSecretKey) {
      setDecError('Please enter Step 1: Secret Key shared with you.');
      return;
    }
    if (!decInput.trim()) {
      setDecError('Please paste Step 2: Encrypted Password (or load a .json file).');
      return;
    }

    setIsDecrypting(true);
    try {
      const result = await decryptSecret(decInput, decSecretKey);
      setDecryptResult(result);
      onLog({
        action: 'Decrypted',
        reference: result.label || 'Shared password',
        detail: `${result.sourceFormat === 'json' ? 'JSON file' : 'Code/message'} · ${result.iterations.toLocaleString()} iterations`,
        status: 'Verified',
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Could not unlock. Check that your Secret Key and encrypted code are exact.';
      setDecError(message);
      onLog({
        action: 'Decrypted',
        reference: livePreview.envelope?.metadata.label || 'Unverified entry',
        detail: 'Wrong Secret Key or altered code',
        status: 'Failed',
      });
    } finally {
      setIsDecrypting(false);
    }
  }

  function handleDownloadJson() {
    if (!encryptResult) return;
    onActivity();
    const safeName =
      (encryptResult.label || 'password')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) || 'password';
    const blob = new Blob([encryptResult.jsonEnvelope], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `aegis-${safeName}.aca.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function readEnvelopeFile(file: File) {
    onActivity();
    try {
      const text = await file.text();
      setDecInput(text);
      setDecError(null);
      setDecryptResult(null);
    } catch {
      setDecError('Could not read the selected file.');
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) void readEnvelopeFile(file);
    e.target.value = '';
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void readEnvelopeFile(file);
  }

  const activeOutputText = encryptResult
    ? outputTab === 'token'
      ? encryptResult.token
      : outputTab === 'message'
        ? encryptResult.shareMessage
        : encryptResult.jsonEnvelope
    : '';

  const formattedIdle =
    remainingIdleSeconds !== null
      ? `${Math.floor(remainingIdleSeconds / 60)}:${String(remainingIdleSeconds % 60).padStart(2, '0')}`
      : null;

  return (
    <div className="space-y-8">
      {/* Friendly Header */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <h1 className="text-[clamp(1.75rem,3vw,2.35rem)] font-bold tracking-tight text-slate-900 dark:text-slate-50 leading-tight text-balance">
            Share Passwords Safely
          </h1>
          <p className="text-[15px] text-slate-600 dark:text-slate-400 leading-relaxed">
            Lock a password with a Secret Key before sending it to a teammate at Athena Cybercraft Aegis Pvt Ltd. Everything happens safely inside your browser—nothing is ever uploaded.
          </p>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400 pt-0.5">
            <span>Step 1. Secret Key</span>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">→</span>
            <span>Step 2. Password</span>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">→</span>
            <span>Send safely</span>
          </div>
        </div>

        {/* Workspace Toolbar Controls */}
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg px-3 py-2">
            <label htmlFor="auto-clear-select" className="text-slate-500 dark:text-slate-400 whitespace-nowrap">
              Auto-wipe
            </label>
            <select
              id="auto-clear-select"
              value={autoClearMinutes}
              onChange={(e) => onAutoClearChange(Number(e.target.value))}
              className="bg-transparent font-medium text-slate-900 dark:text-slate-100 focus:outline-none cursor-pointer"
            >
              <option value={2} className="bg-white dark:bg-slate-900">2 min</option>
              <option value={5} className="bg-white dark:bg-slate-900">5 min</option>
              <option value={15} className="bg-white dark:bg-slate-900">15 min</option>
              <option value={0} className="bg-white dark:bg-slate-900">Off</option>
            </select>
            {formattedIdle && (
              <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500 pl-1 border-l border-slate-200 dark:border-slate-700">
                {formattedIdle}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{isDark ? 'Light' : 'Dark'}</span>
          </button>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div
          role="tablist"
          aria-label="Choose action"
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800"
        >
          <button
            role="tab"
            type="button"
            aria-selected={mode === 'encrypt'}
            onClick={() => {
              onModeChange('encrypt');
              onActivity();
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'encrypt'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Lock className="w-4 h-4" />
            <span>Lock (Encrypt)</span>
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={mode === 'decrypt'}
            onClick={() => {
              onModeChange('decrypt');
              onActivity();
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'decrypt'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Unlock className="w-4 h-4" />
            <span>Unlock (Decrypt)</span>
          </button>
        </div>

        {clipboardTimer !== null && (
          <div className="flex items-center gap-3 text-xs text-slate-700 dark:text-slate-300">
            <span className="font-mono tabular-nums">
              Clipboard clears in {clipboardTimer}s
            </span>
            <button
              type="button"
              onClick={() => void clearClipboardNow(true)}
              className="font-medium text-[#1E3A5F] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Clear now
            </button>
          </div>
        )}
        {clipboardTimer === null && copiedKey === 'clipboard-cleared' && (
          <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
            Clipboard cleared
          </span>
        )}
      </div>

      {/* Main Two-Column Workbench */}
      {mode === 'encrypt' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Encrypt Form: Strictly 1. Secret Key -> 2. Password want to share */}
          <form
            onSubmit={handleEncrypt}
            className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-7"
          >
            {/* 1. Secret Key */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <label
                  htmlFor="enc-secret-key"
                  className="text-base font-semibold text-slate-900 dark:text-slate-50"
                >
                  1. Secret Key
                </label>
                <button
                  type="button"
                  onClick={handleSuggestSecretKey}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E3A5F] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Suggest strong key</span>
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                The key used to lock and unlock the password. Share this with your teammate separately (for example on a phone call or Signal).
              </p>
              <div className="relative pt-0.5">
                <input
                  id="enc-secret-key"
                  type={showEncSecretKey ? 'text' : 'password'}
                  autoComplete="new-password"
                  spellCheck={false}
                  value={encSecretKey}
                  onChange={(e) => {
                    setEncSecretKey(e.target.value);
                    setEncError(null);
                    onActivity();
                  }}
                  placeholder="Enter a Secret Key (example: Cedar-River-Atlas-42)"
                  className="w-full pl-4 pr-12 py-3 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#1E3A5F] dark:focus:border-sky-500 focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowEncSecretKey((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
                  aria-label={showEncSecretKey ? 'Hide Secret Key' : 'Show Secret Key'}
                >
                  {showEncSecretKey ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              <EntropyBar report={keyStrength} />
            </div>

            <div className="border-t border-slate-100 dark:border-slate-800" />

            {/* 2. Password you want to share */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <label
                  htmlFor="enc-password-share"
                  className="text-base font-semibold text-slate-900 dark:text-slate-50"
                >
                  2. Password you want to share
                </label>
                <button
                  type="button"
                  onClick={handleGeneratePasswordToShare}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E3A5F] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Generate password</span>
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                The real account password, API key, or PIN you need to send safely.
              </p>
              <div className="relative pt-0.5">
                <input
                  id="enc-password-share"
                  type={showPasswordToShare ? 'text' : 'password'}
                  autoComplete="off"
                  spellCheck={false}
                  value={passwordToShare}
                  onChange={(e) => {
                    setPasswordToShare(e.target.value);
                    setEncError(null);
                    onActivity();
                  }}
                  placeholder="Type or paste the password to lock"
                  className="w-full pl-4 pr-12 py-3 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#1E3A5F] dark:focus:border-sky-500 focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPasswordToShare((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
                  aria-label={showPasswordToShare ? 'Hide password' : 'Show password'}
                >
                  {showPasswordToShare ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Optional Advanced Drawer */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowMoreOptions((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer"
              >
                {showMoreOptions ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
                <span>More options (optional name, note, or extra check)</span>
              </button>

              {showMoreOptions && (
                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                  {/* Optional Label */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="enc-label"
                      className="text-sm font-medium text-slate-800 dark:text-slate-200"
                    >
                      Name / label
                    </label>
                    <input
                      id="enc-label"
                      type="text"
                      maxLength={120}
                      value={label}
                      onChange={(e) => {
                        setLabel(e.target.value);
                        onActivity();
                      }}
                      placeholder="e.g. Office Wi-Fi, Staging DB, or Client Portal"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950/60 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#1E3A5F] dark:focus:border-sky-500 focus:outline-none transition-colors"
                    />
                  </div>

                  {/* Optional Note */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="enc-note"
                      className="text-sm font-medium text-slate-800 dark:text-slate-200"
                    >
                      Extra note (hidden & locked)
                    </label>
                    <textarea
                      id="enc-note"
                      rows={2}
                      value={note}
                      onChange={(e) => {
                        setNote(e.target.value);
                        onActivity();
                      }}
                      placeholder="Optional username, login link, or instructions"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950/60 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#1E3A5F] dark:focus:border-sky-500 focus:outline-none transition-colors resize-y"
                    />
                  </div>

                  {/* Confirm Secret Key Option */}
                  <div className="space-y-2">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={requireConfirm}
                        onChange={(e) => setRequireConfirm(e.target.checked)}
                        className="rounded border-slate-300 dark:border-slate-600 accent-[#1E3A5F] dark:accent-sky-500"
                      />
                      <span>Type Secret Key twice to avoid typos</span>
                    </label>
                    {requireConfirm && (
                      <input
                        id="enc-secret-key-confirm"
                        type={showEncSecretKey ? 'text' : 'password'}
                        autoComplete="new-password"
                        spellCheck={false}
                        value={encSecretKeyConfirm}
                        onChange={(e) => {
                          setEncSecretKeyConfirm(e.target.value);
                          onActivity();
                        }}
                        placeholder="Re-enter your Secret Key"
                        className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950/60 text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#1E3A5F] dark:focus:border-sky-500 focus:outline-none transition-colors"
                      />
                    )}
                  </div>

                  {/* Protection Strength */}
                  <div className="space-y-2">
                    <span className="block text-sm font-medium text-slate-800 dark:text-slate-200">
                      Protection level
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {(['standard', 'high'] as KdfProfileId[]).map((profileId) => {
                        const item = KDF_PROFILES[profileId];
                        const selected = kdfProfile === profileId;
                        return (
                          <button
                            key={profileId}
                            type="button"
                            onClick={() => setKdfProfile(profileId)}
                            className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                              selected
                                ? 'border-[#1E3A5F] bg-[#1E3A5F]/[0.04] dark:border-sky-500 dark:bg-sky-500/10'
                                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                            }`}
                          >
                            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {item.label}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                              {item.iterations.toLocaleString()} iterations
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {encError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-sm text-red-800 dark:text-red-300"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{encError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={isEncrypting}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                <span>{isEncrypting ? 'Locking password…' : 'Lock Password'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEncSecretKey('');
                  setPasswordToShare('');
                  setEncSecretKeyConfirm('');
                  setLabel('');
                  setNote('');
                  setEncError(null);
                  setEncryptResult(null);
                }}
                className="px-4 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Clear fields
              </button>
            </div>
          </form>

          {/* Encrypt Output Column */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-7 space-y-5">
            {!encryptResult ? (
              <div className="space-y-6">
                <div className="space-y-2">
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                    How to use this
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                    After you click <strong className="font-medium text-slate-800 dark:text-slate-200">Lock Password</strong>, your encrypted message appears here ready to copy.
                  </p>
                </div>

                <ol className="space-y-3.5 text-sm text-slate-600 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-5">
                  <li className="flex gap-3">
                    <span className="font-mono text-xs font-semibold text-[#1E3A5F] dark:text-sky-400 pt-0.5 tabular-nums">
                      01
                    </span>
                    <span>
                      Enter a <strong className="font-medium text-slate-900 dark:text-slate-100">Secret Key</strong> you will tell your teammate separately.
                    </span>
                  </li>
                  <li className="flex gap-3">
                    <span className="font-mono text-xs font-semibold text-[#1E3A5F] dark:text-sky-400 pt-0.5 tabular-nums">
                      02
                    </span>
                    <span>
                      Enter the <strong className="font-medium text-slate-900 dark:text-slate-100">Password you want to share</strong>.
                    </span>
                  </li>
                  <li className="flex gap-3">
                    <span className="font-mono text-xs font-semibold text-[#1E3A5F] dark:text-sky-400 pt-0.5 tabular-nums">
                      03
                    </span>
                    <span>
                      Send the locked message by email or chat, and send the Secret Key by phone or Signal.
                    </span>
                  </li>
                </ol>

                <p className="text-xs text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-4">
                  Protected with AES-256-GCM encryption inside your browser. Zero data is stored on any server.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                      Locked & Ready to Send
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                      <span>{encryptResult.label || 'Shared password'}</span>
                      <span aria-hidden="true">·</span>
                      <span>AES-256-GCM</span>
                      <span aria-hidden="true">·</span>
                      <span>{encryptResult.byteLength} bytes</span>
                    </div>
                  </div>
                  <ShieldCheck className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                </div>

                {/* Output Format Tabs */}
                <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80">
                  {(
                    [
                      { id: 'message', label: 'Message' },
                      { id: 'token', label: 'Code only' },
                      { id: 'json', label: 'File (.json)' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setOutputTab(tab.id)}
                      className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        outputTab === tab.id
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Output Content */}
                <pre className="vault-scroll max-h-56 overflow-auto p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs text-slate-800 dark:text-slate-200 break-all whitespace-pre-wrap leading-relaxed select-all">
                  {activeOutputText}
                </pre>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => void copyText(activeOutputText, `enc-${outputTab}`)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedKey === `enc-${outputTab}` ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>
                          Copy{' '}
                          {outputTab === 'message'
                            ? 'Message'
                            : outputTab === 'token'
                              ? 'Code'
                              : 'JSON'}
                        </span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Save file</span>
                  </button>
                </div>

                {/* Simple Reminder */}
                <div className="border-t border-slate-100 dark:border-slate-800 pt-4 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  <strong className="font-semibold text-slate-900 dark:text-slate-200">Remember:</strong>{' '}
                  Send this locked message in email/chat, and share your <strong className="font-medium text-slate-900 dark:text-slate-200">Secret Key</strong> separately by phone or Signal.
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Decrypt Form: Matching 1. Secret Key -> 2. Encrypted Password */}
          <form
            onSubmit={handleDecrypt}
            className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-7"
          >
            {/* 1. Secret Key */}
            <div className="space-y-2">
              <label
                htmlFor="dec-secret-key"
                className="block text-base font-semibold text-slate-900 dark:text-slate-50"
              >
                1. Secret Key
              </label>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Enter the same Secret Key your teammate shared with you separately.
              </p>
              <div className="relative pt-0.5">
                <input
                  id="dec-secret-key"
                  type={showDecSecretKey ? 'text' : 'password'}
                  autoComplete="off"
                  spellCheck={false}
                  value={decSecretKey}
                  onChange={(e) => {
                    setDecSecretKey(e.target.value);
                    setDecError(null);
                    onActivity();
                  }}
                  placeholder="Enter the Secret Key"
                  className="w-full pl-4 pr-12 py-3 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#1E3A5F] dark:focus:border-sky-500 focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowDecSecretKey((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
                  aria-label={showDecSecretKey ? 'Hide Secret Key' : 'Show Secret Key'}
                >
                  {showDecSecretKey ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="border-t border-slate-100 dark:border-slate-800" />

            {/* 2. Encrypted Password */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragActive(true);
              }}
              onDragLeave={() => setIsDragActive(false)}
              onDrop={handleDrop}
              className="space-y-2"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <label
                  htmlFor="dec-input"
                  className="text-base font-semibold text-slate-900 dark:text-slate-50"
                >
                  2. Encrypted Password
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,.txt,application/json,text/plain"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E3A5F] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload .json file</span>
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Paste the locked message or code (<span className="font-mono">ACA1.…</span>) you received, or drop the <span className="font-mono">.aca.json</span> file below.
              </p>
              <textarea
                id="dec-input"
                rows={5}
                spellCheck={false}
                value={decInput}
                onChange={(e) => {
                  setDecInput(e.target.value);
                  setDecError(null);
                  setDecryptResult(null);
                  onActivity();
                }}
                placeholder="Paste the encrypted message, code, or drag a file here"
                className={`vault-scroll w-full px-4 py-3 text-xs font-mono rounded-lg border transition-colors resize-y focus:outline-none ${
                  isDragActive
                    ? 'border-[#1E3A5F] bg-[#1E3A5F]/5 dark:border-sky-500 dark:bg-sky-500/10'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/70 focus:border-[#1E3A5F] dark:focus:border-sky-500'
                } text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:text-sm placeholder:text-slate-400 dark:placeholder:text-slate-500`}
              />

              {/* Live Preview */}
              {livePreview.envelope && (
                <div className="pt-1.5 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                    <FileKey2 className="w-3.5 h-3.5 text-[#1E3A5F] dark:text-sky-400 shrink-0" />
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {livePreview.envelope.metadata.label || 'Shared password'}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                    <span>
                      Locked on {new Date(livePreview.envelope.metadata.ts).toLocaleDateString()}
                    </span>
                  </div>
                  {livePreview.envelope.outerLabelMismatch && (
                    <div className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 rounded-lg p-2.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>
                        Warning: The outer file label does not match the locked label inside. Check carefully before trusting the file name.
                      </span>
                    </div>
                  )}
                </div>
              )}
              {livePreview.error && decInput.trim().length > 8 && (
                <p className="text-xs text-amber-700 dark:text-amber-400 pt-1">
                  {livePreview.error}
                </p>
              )}
            </div>

            {decError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-sm text-red-800 dark:text-red-300"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{decError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={isDecrypting}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Unlock className="w-4 h-4" />
                <span>{isDecrypting ? 'Unlocking…' : 'Unlock Password'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDecSecretKey('');
                  setDecInput('');
                  setDecError(null);
                  setDecryptResult(null);
                  setRevealDecrypted(false);
                }}
                className="px-4 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Clear fields
              </button>
            </div>
          </form>

          {/* Decrypt Output Column */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-7 space-y-5">
            {!decryptResult ? (
              <div className="space-y-5">
                <div className="space-y-2">
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                    Unlocked Password
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                    Once unlocked, the password stays hidden until you click <strong className="font-medium text-slate-800 dark:text-slate-200">Show</strong> or <strong className="font-medium text-slate-800 dark:text-slate-200">Copy</strong>. Copying clears your clipboard automatically after 30 seconds.
                  </p>
                </div>

                <div className="border-t border-slate-100 dark:border-slate-800 pt-4 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  If you enter the wrong Secret Key—or if even one letter of the encrypted message was changed—unlocking stops automatically to protect you.
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                      Password Unlocked
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                      <span>{decryptResult.label || 'Shared password'}</span>
                      <span aria-hidden="true">·</span>
                      <span>Verified safe</span>
                      {decryptResult.createdAt && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{new Date(decryptResult.createdAt).toLocaleDateString()}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <ShieldCheck className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                </div>

                {decryptResult.outerLabelMismatch && (
                  <div className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 rounded-lg p-3">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      The password itself is genuine, but the file name wrapper was changed. The verified name is: <strong className="font-semibold">{decryptResult.label || 'None'}</strong>.
                    </span>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-600 dark:text-slate-400">
                      Password
                    </span>
                    <button
                      type="button"
                      onClick={() => setRevealDecrypted((prev) => !prev)}
                      className="inline-flex items-center gap-1 font-medium text-[#1E3A5F] dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      {revealDecrypted ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Hide</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>Show</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="px-4 py-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-sm text-slate-900 dark:text-slate-100 break-all select-all">
                    {revealDecrypted
                      ? decryptResult.secret
                      : '•'.repeat(Math.min(32, Math.max(12, decryptResult.secret.length)))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => void copySensitive(decryptResult.secret, 'dec-secret', 30)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'dec-secret' ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copied (clears in 30s)</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Password</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDecryptResult(null);
                      setDecSecretKey('');
                      setRevealDecrypted(false);
                    }}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hide & Clear</span>
                  </button>
                </div>

                {decryptResult.note && (
                  <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-600 dark:text-slate-400">
                        Extra note
                      </span>
                      <button
                        type="button"
                        onClick={() => void copySensitive(decryptResult.note!, 'dec-note', 30)}
                        className="font-medium text-[#1E3A5F] dark:text-sky-400 hover:underline cursor-pointer"
                      >
                        {copiedKey === 'dec-note' ? 'Copied' : 'Copy note'}
                      </button>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                      {revealDecrypted ? decryptResult.note : 'Click Show above to view this note.'}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* In-Memory Non-Sensitive Session Activity Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Recent Activity (this tab only)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Never records your Secret Key or passwords. Cleared automatically when you close or refresh the page.
            </p>
          </div>
          {sessionLogs.length > 0 && (
            <button
              type="button"
              onClick={onClearLogs}
              className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Clear list
            </button>
          )}
        </div>

        {sessionLogs.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Nothing yet. When you lock or unlock a password above, a quick confirmation will show here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-6 font-medium">Time</th>
                  <th className="py-2.5 px-4 font-medium">Action</th>
                  <th className="py-2.5 px-4 font-medium">Label</th>
                  <th className="py-2.5 px-4 font-medium">Details</th>
                  <th className="py-2.5 px-6 font-medium text-right">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {sessionLogs.map((entry) => (
                  <tr
                    key={entry.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-2.5 px-6 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {entry.timestamp}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {entry.action === 'Encrypted'
                        ? 'Locked'
                        : entry.action === 'Decrypted'
                          ? 'Unlocked'
                          : entry.action}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300 max-w-[240px] truncate">
                      {entry.reference}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {entry.detail}
                    </td>
                    <td
                      className={`py-2.5 px-6 text-xs font-medium text-right whitespace-nowrap ${
                        entry.status === 'Failed'
                          ? 'text-red-700 dark:text-red-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {entry.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
