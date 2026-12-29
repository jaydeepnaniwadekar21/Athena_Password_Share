import { useState } from 'react';
import { Lock, Shield, Unlock } from 'lucide-react';
import shieldImageSrc from '../assets/images/aegis_vault_material_1798546061646.jpg';

const SHIELD_IMAGE_SRC = shieldImageSrc;

export function SecurityGuideView() {
  const [imageError, setImageError] = useState(false);

  return (
    <div className="space-y-10">
      {/* Intro Split with Shield Visual */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-4">
          <h1 className="text-[clamp(1.75rem,3.2vw,2.5rem)] font-bold tracking-tight text-slate-900 dark:text-slate-50 leading-tight text-balance">
            Simple Security Guide for Our Team
          </h1>
          <p className="text-[15px] text-slate-600 dark:text-slate-400 leading-relaxed">
            This app locks passwords right inside your web browser before you send them by email or chat. Only someone who has your Secret Key can unlock the password—and nothing you type is ever sent to a server or saved online.
          </p>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400 pt-1">
            <span>Athena Cybercraft Aegis Pvt Ltd</span>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
            <span>Employee Safety Protocol</span>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="relative h-64 lg:h-full min-h-[260px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
            {!imageError ? (
              <img
                src={SHIELD_IMAGE_SRC}
                alt="Precision-milled slate aluminum geometric shield sculpture representing Athena Cybercraft Aegis cryptographic protection"
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-900 dark:to-slate-950 text-slate-500 dark:text-slate-400 p-6">
                <Shield className="w-10 h-10 stroke-[1.5]" />
                <span className="text-sm font-medium">Athena Cybercraft Aegis</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Step-by-Step Encryption & Decryption */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Encryption Steps */}
        <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-7 space-y-5">
          <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-4">
            <Lock className="w-5 h-5 text-[#1E3A5F] dark:text-sky-400 shrink-0" />
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                How to Encrypt (Lock) a Password
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Follow these steps when sending a password to a teammate.
              </p>
            </div>
          </div>

          <ol className="space-y-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-[#1E3A5F] dark:text-sky-400 pt-0.5 tabular-nums shrink-0">
                01
              </span>
              <span>
                Open the <strong className="font-semibold text-slate-900 dark:text-slate-100">Encrypt &amp; Decrypt</strong> tab and select <strong className="font-semibold text-slate-900 dark:text-slate-100">Lock (Encrypt)</strong>.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-[#1E3A5F] dark:text-sky-400 pt-0.5 tabular-nums shrink-0">
                02
              </span>
              <span>
                In <strong className="font-semibold text-slate-900 dark:text-slate-100">1. Secret Key</strong>, enter a strong key (or click <strong className="font-medium text-slate-900 dark:text-slate-100">Suggest strong key</strong>). This acts like the padlock key.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-[#1E3A5F] dark:text-sky-400 pt-0.5 tabular-nums shrink-0">
                03
              </span>
              <span>
                In <strong className="font-semibold text-slate-900 dark:text-slate-100">2. Password you want to share</strong>, type or paste the real password you need to send.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-[#1E3A5F] dark:text-sky-400 pt-0.5 tabular-nums shrink-0">
                04
              </span>
              <span>
                Optional: open <strong className="font-medium text-slate-900 dark:text-slate-100">More options</strong> to add a short label (like &ldquo;Office Wi-Fi&rdquo;) or extra notes.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-[#1E3A5F] dark:text-sky-400 pt-0.5 tabular-nums shrink-0">
                05
              </span>
              <span>
                Click <strong className="font-semibold text-slate-900 dark:text-slate-100">Lock Password</strong>, then copy the <strong className="font-medium text-slate-900 dark:text-slate-100">Message</strong>, <strong className="font-medium text-slate-900 dark:text-slate-100">Code</strong>, or save the <strong className="font-medium text-slate-900 dark:text-slate-100">.aca.json</strong> file.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-[#1E3A5F] dark:text-sky-400 pt-0.5 tabular-nums shrink-0">
                06
              </span>
              <span>
                Send the locked message by email or chat, and share the <strong className="font-semibold text-slate-900 dark:text-slate-100">Secret Key separately</strong> (phone call, SMS, or Signal).
              </span>
            </li>
          </ol>
        </article>

        {/* Decryption Steps */}
        <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-7 space-y-5">
          <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-4">
            <Unlock className="w-5 h-5 text-[#1E3A5F] dark:text-sky-400 shrink-0" />
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                How to Decrypt (Unlock) a Password
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Follow these steps when you receive a locked password.
              </p>
            </div>
          </div>

          <ol className="space-y-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-[#1E3A5F] dark:text-sky-400 pt-0.5 tabular-nums shrink-0">
                01
              </span>
              <span>
                Open the <strong className="font-semibold text-slate-900 dark:text-slate-100">Encrypt &amp; Decrypt</strong> tab and select <strong className="font-semibold text-slate-900 dark:text-slate-100">Unlock (Decrypt)</strong>.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-[#1E3A5F] dark:text-sky-400 pt-0.5 tabular-nums shrink-0">
                02
              </span>
              <span>
                In <strong className="font-semibold text-slate-900 dark:text-slate-100">1. Secret Key</strong>, type the exact Secret Key your teammate shared with you.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-[#1E3A5F] dark:text-sky-400 pt-0.5 tabular-nums shrink-0">
                03
              </span>
              <span>
                In <strong className="font-semibold text-slate-900 dark:text-slate-100">2. Encrypted Password</strong>, paste the full message or <span className="font-mono text-slate-900 dark:text-slate-100">ACA1.…</span> code, or click <strong className="font-medium text-slate-900 dark:text-slate-100">Upload .json file</strong>.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-[#1E3A5F] dark:text-sky-400 pt-0.5 tabular-nums shrink-0">
                04
              </span>
              <span>
                Click <strong className="font-semibold text-slate-900 dark:text-slate-100">Unlock Password</strong>. If the key is wrong or the code was changed, unlocking stops automatically to keep you safe.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-[#1E3A5F] dark:text-sky-400 pt-0.5 tabular-nums shrink-0">
                05
              </span>
              <span>
                Click <strong className="font-medium text-slate-900 dark:text-slate-100">Show</strong> to read the password or <strong className="font-semibold text-slate-900 dark:text-slate-100">Copy Password</strong> to use it (your clipboard clears itself after 30 seconds).
              </span>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-[#1E3A5F] dark:text-sky-400 pt-0.5 tabular-nums shrink-0">
                06
              </span>
              <span>
                When finished, click <strong className="font-semibold text-slate-900 dark:text-slate-100">Hide &amp; Clear</strong> or <strong className="font-medium text-slate-900 dark:text-slate-100">Clear Session</strong> in the top bar.
              </span>
            </li>
          </ol>
        </article>
      </section>

      {/* Four Easy Safety Rules */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
          Four Everyday Safety Rules
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              01. Never send both in the same chat
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Always send the locked message and the Secret Key through two different channels. For example: email the locked message, then read the Secret Key over a phone call.
            </p>
          </article>

          <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              02. Use a fresh Secret Key each time
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Do not reuse your personal login password as a Secret Key. Click <strong className="font-medium text-slate-800 dark:text-slate-200">Suggest strong key</strong> to get an easy-to-read 5-word key every time.
            </p>
          </article>

          <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              03. Keep labels simple and non-secret
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Optional labels help teammates recognize which password a file holds, and they are locked against edits—but they stay readable. Avoid putting usernames or account numbers in the label.
            </p>
          </article>

          <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              04. Clear your screen and update passwords
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Once you save the unlocked password in your team password manager, wipe the browser tab. For high-risk shared accounts, change the password regularly.
            </p>
          </article>
        </div>
      </section>

      {/* Plain-English Protection Summary */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            How Your Data Stays Protected
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {[
                [
                  'Encryption method',
                  'AES-256-GCM — the industry-standard lock used by banks and governments.',
                ],
                [
                  'Tamper check',
                  '128-bit verification seal — if even one character in the code or label is altered, unlocking refuses to run.',
                ],
                [
                  'Secret Key protection',
                  'PBKDF2-SHA256 stretches your Secret Key 310,000 times (Standard) or 600,000 times (High Assurance) to slow down guessing attacks.',
                ],
                [
                  'Unique every time',
                  'A brand-new random salt (16 bytes) and nonce (12 bytes) are created for every lock, so locking the same password twice always produces different codes.',
                ],
                [
                  'Where data goes',
                  'Nowhere. All locking and unlocking runs inside your browser memory using the built-in Web Crypto API.',
                ],
                [
                  'Auto-cleanup',
                  'Copied passwords clear from your clipboard after 30 seconds, and the app can auto-wipe idle fields after 2, 5, or 15 minutes.',
                ],
              ].map(([topic, explanation]) => (
                <tr key={topic}>
                  <th className="py-3.5 px-6 font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap w-56 align-top">
                    {topic}
                  </th>
                  <td className="py-3.5 px-6 text-slate-600 dark:text-slate-400 leading-relaxed">
                    {explanation}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
