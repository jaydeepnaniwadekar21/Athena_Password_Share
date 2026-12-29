import { useState } from 'react';
import { Shield } from 'lucide-react';

const SHIELD_IMAGE_SRC = '/src/assets/images/aegis_vault_material_1798546061646.jpg';

export function SecurityGuideView() {
  const [imageError, setImageError] = useState(false);

  return (
    <div className="space-y-10">
      {/* Split Overview with Generated Matte Slate Shield Visual */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-4">
          <h1 className="text-[clamp(1.75rem,3.2vw,2.5rem)] font-bold tracking-tight text-slate-900 dark:text-slate-50 leading-tight text-balance">
            Security Protocol for Athena Cybercraft Aegis Employees
          </h1>
          <p className="text-[15px] text-slate-600 dark:text-slate-400 leading-relaxed">
            This utility uses native browser cryptography to seal passwords before they ever cross email, chat, or issue trackers. Because decryption runs exclusively in your browser memory, our servers never see your secrets or passphrases.
          </p>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400 pt-1">
            <span>Athena Cybercraft Aegis Pvt Ltd</span>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
            <span>Internal Credential Handling Guide</span>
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

      {/* Four Numbered Operating Rules */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2.5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            01. Always Use Two Separate Channels
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Send the encrypted <span className="font-mono text-slate-800 dark:text-slate-200">ACA1.</span> token or <span className="font-mono text-slate-800 dark:text-slate-200">.aca.json</span> file through one medium (for example email, Teams, or a ticket) and deliver the decryption passphrase through another (phone call, SMS, or Signal).
          </p>
        </article>

        <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2.5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            02. Never Re-Use Login Passwords as Passphrases
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Create a fresh passphrase for each credential exchange using the built-in Generator tab. A 5-word random passphrase with a number is fast to read aloud over a call and resistant to automated cracking.
          </p>
        </article>

        <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2.5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            03. Choose Safe Non-Secret Labels
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Reference labels are bound into the AES-GCM authentication tag so tampering fails immediately, but labels remain readable in plain text to help recipients identify the file. Avoid putting usernames, account numbers, or secrets in the label.
          </p>
        </article>

        <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2.5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            04. Rotate Shared Credentials After Onboarding
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Encrypted sharing reduces exposure in transit, not after receipt. After an employee imports a decrypted credential into the company password manager, wipe the browser session and rotate shared root credentials on schedule.
          </p>
        </article>
      </section>

      {/* Cryptographic Specification Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Cryptographic Specification
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {[
                ['Symmetric Cipher', 'AES-256-GCM (Web Crypto API, native browser implementation)'],
                ['Authentication Tag', '128-bit GHASH tag verifying both ciphertext and AAD metadata'],
                ['Key Derivation', 'PBKDF2 with HMAC-SHA-256 (extractable: false)'],
                ['Iteration Profiles', 'Standard: 310,000 · High Assurance: 600,000'],
                ['Randomness', 'Fresh 16-byte salt and 12-byte IV via crypto.getRandomValues'],
                ['Metadata Binding', 'Reference label & ISO timestamp bound via AES-GCM Additional Authenticated Data'],
                ['Transport Formats', 'Compact base64url token (ACA1.) and .aca.json wrapper file'],
                ['Persistence & Network', 'Zero server transmission · Zero localStorage or cookie storage of secrets'],
              ].map(([spec, detail]) => (
                <tr key={spec}>
                  <th className="py-3 px-6 font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap w-56">
                    {spec}
                  </th>
                  <td className="py-3 px-6 text-slate-900 dark:text-slate-100">
                    {detail}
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
