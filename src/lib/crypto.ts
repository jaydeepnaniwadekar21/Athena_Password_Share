/**
 * Zero-knowledge client-side cryptographic engine for Athena Cybercraft Aegis Pvt Ltd.
 *
 * Uses exclusively the native browser Web Crypto API:
 * - Cipher: AES-256-GCM (authenticated encryption with 128-bit tag)
 * - Key Derivation: PBKDF2 with HMAC-SHA-256
 * - Authenticated Metadata (AAD): UTF-8 JSON envelope metadata bound into the GCM tag
 * - Transport Format: ACA1.<base64url> or .aca.json wrapper containing the ACA1 token
 */

export const ENVELOPE_PREFIX = 'ACA1.';
export const ENVELOPE_VERSION = 1;
export const SALT_LENGTH = 16;
export const IV_LENGTH = 12;
export const MIN_ITERATIONS = 100_000;
export const MAX_ITERATIONS = 5_000_000;

export type KdfProfileId = 'standard' | 'high';

export interface KdfProfile {
  id: KdfProfileId;
  label: string;
  iterations: number;
  summary: string;
}

export const KDF_PROFILES: Record<KdfProfileId, KdfProfile> = {
  standard: {
    id: 'standard',
    label: 'Standard',
    iterations: 310_000,
    summary: 'OWASP baseline · 310,000 PBKDF2-SHA256 iterations',
  },
  high: {
    id: 'high',
    label: 'High Assurance',
    iterations: 600_000,
    summary: 'Executive & root secrets · 600,000 PBKDF2-SHA256 iterations',
  },
};

export interface AuthenticatedMetadata {
  v: 1;
  app: 'ACA';
  label?: string;
  ts: string;
}

export interface ParsedEnvelope {
  valid: boolean;
  sourceFormat: 'token' | 'json';
  token: string;
  version: number;
  cipher: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  saltLength: number;
  ivLength: number;
  aadLength: number;
  ciphertextLength: number;
  metadata: AuthenticatedMetadata;
  outerLabelMismatch?: boolean;
  outerLabel?: string;
  rawSaltHex: string;
  rawIvHex: string;
  error?: string;
  salt: Uint8Array;
  iv: Uint8Array;
  aadBytes: Uint8Array;
  ciphertext: Uint8Array;
}

export interface EncryptInput {
  secret: string;
  note?: string;
  passphrase: string;
  label?: string;
  profile: KdfProfileId;
}

export interface EncryptResult {
  token: string;
  jsonEnvelope: string;
  shareMessage: string;
  createdAt: string;
  iterations: number;
  label?: string;
  byteLength: number;
}

export interface DecryptResult {
  secret: string;
  note?: string;
  createdAt?: string;
  label?: string;
  iterations: number;
  sourceFormat: 'token' | 'json';
  outerLabelMismatch: boolean;
}

export interface JsonEnvelopeFile {
  format: 'athena-aegis-envelope';
  version: 1;
  cipher: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  label?: string;
  createdAt: string;
  token: string;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true });

export function isWebCryptoAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.crypto !== 'undefined' &&
    typeof window.crypto.subtle !== 'undefined' &&
    typeof window.crypto.getRandomValues === 'function'
  );
}

function assertWebCrypto(): void {
  if (!isWebCryptoAvailable()) {
    throw new Error(
      'Web Crypto API is unavailable. Open this page in a modern browser over HTTPS or localhost.'
    );
  }
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(input: string): Uint8Array {
  const sanitized = input.replace(/\s+/g, '');
  if (!/^[A-Za-z0-9\-_]+$/.test(sanitized)) {
    throw new Error('Encrypted token contains invalid characters.');
  }
  const padded = sanitized
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(sanitized.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function zeroBytes(bytes: Uint8Array): void {
  bytes.fill(0);
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function deriveAesKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number,
  usage: KeyUsage[]
): Promise<CryptoKey> {
  const passBytes = textEncoder.encode(passphrase);
  try {
    const keyMaterial = await window.crypto.subtle.importKey(
      'raw',
      toArrayBuffer(passBytes),
      'PBKDF2',
      false,
      ['deriveKey']
    );

    return await window.crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: toArrayBuffer(salt),
        iterations,
        hash: 'SHA-256',
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      usage
    );
  } finally {
    zeroBytes(passBytes);
  }
}

export function buildShareMessage(result: EncryptResult): string {
  const lines = [
    'Athena Cybercraft Aegis Pvt Ltd — Encrypted Credential',
  ];
  if (result.label) {
    lines.push(`Reference: ${result.label}`);
  }
  lines.push(`Created: ${new Date(result.createdAt).toLocaleString()}`);
  lines.push(
    `Encryption: AES-256-GCM · PBKDF2-SHA256 (${result.iterations.toLocaleString()} iterations)`
  );
  lines.push('');
  lines.push(result.token);
  lines.push('');
  lines.push(
    'Unlock safely using the Athena Cybercraft Aegis Vault app. Ask the sender for the Secret Key separately (phone call or Signal).'
  );
  return lines.join('\n');
}

export async function encryptSecret(input: EncryptInput): Promise<EncryptResult> {
  assertWebCrypto();

  if (!input.secret.trim() && input.secret.length === 0) {
    throw new Error('Enter a password or secret to encrypt.');
  }
  if (!input.passphrase || input.passphrase.length === 0) {
    throw new Error('Enter an encryption passphrase.');
  }

  const profile = KDF_PROFILES[input.profile];
  const createdAt = new Date().toISOString();
  const cleanLabel = input.label?.trim().slice(0, 120) || undefined;
  const cleanNote = input.note?.trim() || undefined;

  const salt = window.crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
  const iv = window.crypto.getRandomValues(new Uint8Array(IV_LENGTH));

  const metadata: AuthenticatedMetadata = {
    v: 1,
    app: 'ACA',
    ts: createdAt,
    ...(cleanLabel ? { label: cleanLabel } : {}),
  };

  const aadBytes = textEncoder.encode(JSON.stringify(metadata));
  if (aadBytes.length > 65535) {
    throw new Error('Reference label is too long.');
  }

  const payload = JSON.stringify({
    secret: input.secret,
    ...(cleanNote ? { note: cleanNote } : {}),
    createdAt,
  });
  const plainBytes = textEncoder.encode(payload);

  let ciphertext: Uint8Array;
  try {
    const key = await deriveAesKey(input.passphrase, salt, profile.iterations, ['encrypt']);
    const encryptedBuffer = await window.crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv: toArrayBuffer(iv),
        additionalData: toArrayBuffer(aadBytes),
        tagLength: 128,
      },
      key,
      toArrayBuffer(plainBytes)
    );
    ciphertext = new Uint8Array(encryptedBuffer);
  } finally {
    zeroBytes(plainBytes);
  }

  // Binary layout: [version:1][iterations:4 BE][saltLen:1][ivLen:1][aadLen:2 BE][salt][iv][aad][ciphertext]
  const headerLength = 9;
  const totalLength = headerLength + salt.length + iv.length + aadBytes.length + ciphertext.length;
  const packet = new Uint8Array(totalLength);
  const view = new DataView(packet.buffer);

  view.setUint8(0, ENVELOPE_VERSION);
  view.setUint32(1, profile.iterations, false);
  view.setUint8(5, salt.length);
  view.setUint8(6, iv.length);
  view.setUint16(7, aadBytes.length, false);

  let offset = headerLength;
  packet.set(salt, offset);
  offset += salt.length;
  packet.set(iv, offset);
  offset += iv.length;
  packet.set(aadBytes, offset);
  offset += aadBytes.length;
  packet.set(ciphertext, offset);

  const token = `${ENVELOPE_PREFIX}${bytesToBase64Url(packet)}`;

  const jsonObject: JsonEnvelopeFile = {
    format: 'athena-aegis-envelope',
    version: 1,
    cipher: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: profile.iterations,
    ...(cleanLabel ? { label: cleanLabel } : {}),
    createdAt,
    token,
  };

  const result: EncryptResult = {
    token,
    jsonEnvelope: JSON.stringify(jsonObject, null, 2),
    shareMessage: '',
    createdAt,
    iterations: profile.iterations,
    label: cleanLabel,
    byteLength: totalLength,
  };
  result.shareMessage = buildShareMessage(result);
  return result;
}

function extractToken(rawInput: string): {
  token: string;
  sourceFormat: 'token' | 'json';
  outerLabel?: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Paste an encrypted ACA1 token or load an envelope file.');
  }

  // Case 1: JSON envelope file
  if (trimmed.startsWith('{')) {
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(trimmed) as Record<string, unknown>;
    } catch {
      throw new Error('The JSON envelope could not be parsed. Check for missing braces or quotes.');
    }
    if (typeof parsed.token !== 'string' || !parsed.token.trim().startsWith(ENVELOPE_PREFIX)) {
      throw new Error('JSON file does not contain a valid ACA1 encrypted token.');
    }
    return {
      token: parsed.token.trim(),
      sourceFormat: 'json',
      outerLabel: typeof parsed.label === 'string' ? parsed.label : undefined,
    };
  }

  // Case 2: Extract token directly or from a pasted share message
  const match = trimmed.match(/ACA1\.[A-Za-z0-9\-_]+/);
  if (!match) {
    throw new Error('No valid Athena Aegis token (starting with "ACA1.") was found in the input.');
  }

  return {
    token: match[0],
    sourceFormat: 'token',
  };
}

export function parseEnvelope(rawInput: string): ParsedEnvelope {
  const extracted = extractToken(rawInput);
  const body = extracted.token.slice(ENVELOPE_PREFIX.length);
  const packet = base64UrlToBytes(body);

  if (packet.length < 9 + 16 + 12 + 16) {
    throw new Error('Encrypted token is truncated or incomplete.');
  }

  const view = new DataView(packet.buffer, packet.byteOffset, packet.byteLength);
  const version = view.getUint8(0);
  if (version !== ENVELOPE_VERSION) {
    throw new Error(`Unsupported envelope version (${version}). Expected version ${ENVELOPE_VERSION}.`);
  }

  const iterations = view.getUint32(1, false);
  if (iterations < MIN_ITERATIONS || iterations > MAX_ITERATIONS) {
    throw new Error(
      `Envelope iteration count (${iterations.toLocaleString()}) is outside safe bounds.`
    );
  }

  const saltLength = view.getUint8(5);
  const ivLength = view.getUint8(6);
  const aadLength = view.getUint16(7, false);

  if (saltLength < 8 || saltLength > 64) {
    throw new Error('Invalid salt length in envelope header.');
  }
  if (ivLength < 12 || ivLength > 32) {
    throw new Error('Invalid IV length in envelope header.');
  }

  const minTotal = 9 + saltLength + ivLength + aadLength + 16;
  if (packet.length < minTotal) {
    throw new Error('Encrypted token payload is corrupted or truncated.');
  }

  let offset = 9;
  const salt = packet.slice(offset, offset + saltLength);
  offset += saltLength;
  const iv = packet.slice(offset, offset + ivLength);
  offset += ivLength;
  const aadBytes = packet.slice(offset, offset + aadLength);
  offset += aadLength;
  const ciphertext = packet.slice(offset);

  let metadata: AuthenticatedMetadata;
  try {
    const parsedMeta = JSON.parse(textDecoder.decode(aadBytes)) as AuthenticatedMetadata;
    if (parsedMeta.v !== 1 || parsedMeta.app !== 'ACA' || typeof parsedMeta.ts !== 'string') {
      throw new Error('Unexpected envelope metadata.');
    }
    metadata = parsedMeta;
  } catch {
    throw new Error('Envelope metadata header is damaged or invalid.');
  }

  const outerLabelMismatch =
    extracted.sourceFormat === 'json' &&
    extracted.outerLabel !== undefined &&
    extracted.outerLabel.trim() !== (metadata.label ?? '').trim();

  return {
    valid: true,
    sourceFormat: extracted.sourceFormat,
    token: extracted.token,
    version,
    cipher: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations,
    saltLength,
    ivLength,
    aadLength,
    ciphertextLength: ciphertext.length,
    metadata,
    outerLabelMismatch,
    outerLabel: extracted.outerLabel,
    rawSaltHex: bytesToHex(salt),
    rawIvHex: bytesToHex(iv),
    salt,
    iv,
    aadBytes,
    ciphertext,
  };
}

export async function decryptSecret(rawInput: string, passphrase: string): Promise<DecryptResult> {
  assertWebCrypto();

  if (!passphrase || passphrase.length === 0) {
    throw new Error('Enter the Secret Key.');
  }

  const parsed = parseEnvelope(rawInput);
  const key = await deriveAesKey(passphrase, parsed.salt, parsed.iterations, ['decrypt']);

  let decryptedBuffer: ArrayBuffer;
  try {
    decryptedBuffer = await window.crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: toArrayBuffer(parsed.iv),
        additionalData: toArrayBuffer(parsed.aadBytes),
        tagLength: 128,
      },
      key,
      toArrayBuffer(parsed.ciphertext)
    );
  } catch {
    throw new Error(
      'Could not unlock. Check that your Secret Key is exact and that the encrypted message was not changed.'
    );
  }

  const plainBytes = new Uint8Array(decryptedBuffer);
  try {
    const decoded = textDecoder.decode(plainBytes);
    try {
      const obj = JSON.parse(decoded) as { secret?: unknown; note?: unknown; createdAt?: unknown };
      if (typeof obj.secret === 'string') {
        return {
          secret: obj.secret,
          note: typeof obj.note === 'string' ? obj.note : undefined,
          createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : parsed.metadata.ts,
          label: parsed.metadata.label,
          iterations: parsed.iterations,
          sourceFormat: parsed.sourceFormat,
          outerLabelMismatch: Boolean(parsed.outerLabelMismatch),
        };
      }
    } catch {
      // Fallback if payload is plain UTF-8 text
    }
    return {
      secret: decoded,
      createdAt: parsed.metadata.ts,
      label: parsed.metadata.label,
      iterations: parsed.iterations,
      sourceFormat: parsed.sourceFormat,
      outerLabelMismatch: Boolean(parsed.outerLabelMismatch),
    };
  } finally {
    zeroBytes(plainBytes);
  }
}
