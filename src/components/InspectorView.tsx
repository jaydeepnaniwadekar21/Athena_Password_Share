import React, { useMemo, useRef, useState } from 'react';
import { AlertTriangle, ShieldCheck, Upload } from 'lucide-react';
import { MIN_ITERATIONS, parseEnvelope, type ParsedEnvelope } from '../lib/crypto';
import type { SessionLogEntry } from '../types/vault';

interface InspectorViewProps {
  onLog: (entry: Omit<SessionLogEntry, 'id' | 'timestamp'>) => void;
  onActivity: () => void;
}

export function InspectorView({ onLog, onActivity }: InspectorViewProps) {
  const [input, setInput] = useState('');
  const [loggedToken, setLoggedToken] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const inspection = useMemo<{
    data: ParsedEnvelope | null;
    error: string | null;
  }>(() => {
    if (!input.trim()) return { data: null, error: null };
    try {
      const parsed = parseEnvelope(input);
      return { data: parsed, error: null };
    } catch (err) {
      return {
        data: null,
        error: err instanceof Error ? err.message : 'Unable to parse envelope.',
      };
    }
  }, [input]);

  function handleInspectLog(raw: string) {
    try {
      const parsed = parseEnvelope(raw);
      if (parsed.token !== loggedToken) {
        setLoggedToken(parsed.token);
        onLog({
          action: 'Inspected',
          reference: parsed.metadata.label || 'Untitled credential',
          detail: `v${parsed.version} · ${parsed.iterations.toLocaleString()} iterations`,
          status: parsed.outerLabelMismatch ? 'Failed' : 'Verified',
        });
      }
    } catch {
      // Invalid input not logged as verified
    }
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    onActivity();
    const content = await file.text();
    setInput(content);
    handleInspectLog(content);
    e.target.value = '';
  }

  const d = inspection.data;
  const meetsOwasp = d ? d.iterations >= 310_000 : false;

  return (
    <div className="space-y-8">
      <div className="space-y-2 max-w-2xl">
        <h1 className="text-[clamp(1.75rem,3vw,2.35rem)] font-bold tracking-tight text-slate-900 dark:text-slate-50 leading-tight text-balance">
          Verify & Inspect Envelope
        </h1>
        <p className="text-[15px] text-slate-600 dark:text-slate-400 leading-relaxed">
          Check the structure, key derivation strength, and unencrypted header fields of any Athena Aegis token or <span className="font-mono">.aca.json</span> file without entering a passphrase.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Input */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="inspect-input"
              className="text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              Encrypted Envelope
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.txt,application/json,text/plain"
              onChange={handleFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload</span>
            </button>
          </div>

          <textarea
            id="inspect-input"
            rows={10}
            spellCheck={false}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              onActivity();
              handleInspectLog(e.target.value);
            }}
            placeholder="Paste an ACA1. token, full share message, or .aca.json file contents to inspect header parameters..."
            className="vault-scroll w-full px-3.5 py-3 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950/60 text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:text-sm placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#1E3A5F] dark:focus:border-sky-500 focus:outline-none resize-y"
          />

          {input.trim() && (
            <button
              type="button"
              onClick={() => {
                setInput('');
                setLoggedToken(null);
              }}
              className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
            >
              Clear input
            </button>
          )}
        </div>

        {/* Parsed Details */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-7">
          {!input.trim() ? (
            <div className="py-10 text-center space-y-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Awaiting envelope input
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Inspection never requires or reveals the secret passphrase. Only non-secret cryptographic header parameters are displayed.
              </p>
            </div>
          ) : inspection.error ? (
            <div className="flex items-start gap-3 p-4 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-sm text-red-800 dark:text-red-300">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-semibold">Invalid envelope format</div>
                <p className="text-xs leading-relaxed">{inspection.error}</p>
              </div>
            </div>
          ) : d ? (
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                    Valid Envelope Structure
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Parsed from {d.sourceFormat === 'json' ? 'JSON envelope file' : 'compact ACA1 token'} · Format version {d.version}
                  </p>
                </div>
                <ShieldCheck className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
              </div>

              {d.outerLabelMismatch && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-300">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Outer JSON label (&ldquo;{d.outerLabel}&rdquo;) does not match the authenticated AAD label (&ldquo;{d.metadata.label || 'None'}&rdquo;). The wrapper JSON was edited after encryption.
                  </span>
                </div>
              )}

              <dl className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Reference label (AAD)</dt>
                  <dd className="sm:col-span-2 font-medium text-slate-900 dark:text-slate-100">
                    {d.metadata.label || 'Not specified'}
                  </dd>
                </div>
                <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Created timestamp</dt>
                  <dd className="sm:col-span-2 font-mono text-xs text-slate-800 dark:text-slate-200 tabular-nums">
                    {new Date(d.metadata.ts).toLocaleString()} ({d.metadata.ts})
                  </dd>
                </div>
                <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Cipher & tag</dt>
                  <dd className="sm:col-span-2 font-mono text-xs text-slate-800 dark:text-slate-200">
                    {d.cipher} · 128-bit GCM auth tag
                  </dd>
                </div>
                <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Key derivation</dt>
                  <dd className="sm:col-span-2 space-y-0.5">
                    <div className="font-mono text-xs text-slate-900 dark:text-slate-100 tabular-nums">
                      {d.kdf} · {d.iterations.toLocaleString()} iterations
                    </div>
                    <div
                      className={`text-xs ${
                        meetsOwasp
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {meetsOwasp
                        ? 'Meets OWASP PBKDF2-SHA256 baseline (≥ 310,000).'
                        : `Below OWASP baseline; above parser safety floor (${MIN_ITERATIONS.toLocaleString()}).`}
                    </div>
                  </dd>
                </div>
                <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Salt ({d.saltLength} bytes)</dt>
                  <dd className="sm:col-span-2 font-mono text-xs text-slate-700 dark:text-slate-300 break-all">
                    {d.rawSaltHex}
                  </dd>
                </div>
                <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">IV / Nonce ({d.ivLength} bytes)</dt>
                  <dd className="sm:col-span-2 font-mono text-xs text-slate-700 dark:text-slate-300 break-all">
                    {d.rawIvHex}
                  </dd>
                </div>
                <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Payload bytes</dt>
                  <dd className="sm:col-span-2 font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                    {d.ciphertextLength} bytes ciphertext+tag · {d.aadLength} bytes AAD
                  </dd>
                </div>
              </dl>

              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
                Note: Structural inspection confirms valid formatting and readable header fields. Cryptographic authenticity of both ciphertext and label is verified when decrypting with the passphrase.
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
