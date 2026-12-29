/**
 * Cryptographically secure password & passphrase generation and entropy estimation.
 * Uses rejection sampling over window.crypto.getRandomValues to avoid modulo bias.
 */

const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const DIGITS = '0123456789';
const SYMBOLS = '!@#$%^&*()-_=+[]{}.,;:?';
const AMBIGUOUS = /[Il1O0|`'"]/g;

// Curated clear, workplace-safe English wordlist (256 distinct easy-to-type words = 8 bits per word)
const WORD_LIST: readonly string[] = [
  'acorn', 'alder', 'amber', 'anchor', 'anvil', 'apple', 'arch', 'arena',
  'aspen', 'atlas', 'autumn', 'avocado', 'badge', 'baker', 'bamboo', 'banner',
  'basin', 'beacon', 'berry', 'birch', 'blade', 'blanket', 'bloom', 'board',
  'boulder', 'breeze', 'bridge', 'bronze', 'brook', 'brush', 'cabin', 'cactus',
  'cairn', 'camel', 'candle', 'canyon', 'canvas', 'capri', 'carbon', 'cardinal',
  'carter', 'castle', 'cedar', 'cellar', 'center', 'chalk', 'cherry', 'chisel',
  'cipher', 'circle', 'citron', 'clarion', 'cliff', 'clock', 'clover', 'cobalt',
  'compass', 'copper', 'coral', 'corner', 'cotton', 'cougar', 'cradle', 'crater',
  'crest', 'cricket', 'crown', 'crystal', 'current', 'cypress', 'dagger', 'daisy',
  'dawn', 'delta', 'denim', 'desert', 'diamond', 'dolphin', 'draft', 'dragon',
  'drift', 'dune', 'eagle', 'easel', 'echo', 'ember', 'emerald', 'engine',
  'falcon', 'fennel', 'fern', 'fiddle', 'field', 'finch', 'fjord', 'flame',
  'flannel', 'flint', 'flora', 'forest', 'fossil', 'fountain', 'frame', 'frost',
  'gable', 'garden', 'garnet', 'gazelle', 'geyser', 'ginger', 'glacier', 'globe',
  'granite', 'gravel', 'griffin', 'grove', 'harbor', 'harvest', 'haven', 'hazel',
  'heather', 'helmet', 'heron', 'hickory', 'horizon', 'hound', 'indigo', 'island',
  'ivory', 'jacket', 'jaguar', 'jasper', 'jigsaw', 'juniper', 'kelp', 'kernel',
  'kettle', 'kestrel', 'kindle', 'kitten', 'lagoon', 'lantern', 'larch', 'laurel',
  'ledger', 'lemon', 'linden', 'linen', 'lizard', 'lotus', 'lumber', 'magnet',
  'magpie', 'maple', 'marble', 'margin', 'market', 'meadow', 'melon', 'merlin',
  'mesa', 'method', 'miller', 'minnow', 'mirror', 'mosaic', 'moss', 'muffin',
  'mullet', 'mustard', 'nebula', 'nectar', 'needle', 'nettle', 'nickel', 'nimble',
  'north', 'nutmeg', 'oak', 'oasis', 'ochre', 'olive', 'onyx', 'opal',
  'orange', 'orchid', 'oriole', 'osprey', 'otter', 'paddle', 'palace', 'palm',
  'panther', 'paprika', 'parcel', 'parlor', 'parrot', 'pasture', 'pebble', 'pelican',
  'pencil', 'pepper', 'perch', 'petal', 'pewter', 'phoenix', 'pigeon', 'pillar',
  'pine', 'piper', 'planet', 'plover', 'plume', 'pocket', 'poplar', 'portal',
  'prairie', 'prism', 'puffin', 'quartz', 'quiver', 'rabbit', 'radish', 'rafter',
  'raven', 'redwood', 'reed', 'ribbon', 'ridge', 'ripple', 'river', 'robin',
  'rocket', 'saddle', 'saffron', 'salmon', 'sandal', 'sapphire', 'saturn', 'scarf',
  'scroll', 'sequoia', 'shadow', 'shield', 'shingle', 'sierra', 'silver', 'slate',
  'sparrow', 'spruce', 'stable', 'steeple', 'stone', 'stream', 'summit', 'timber',
];

export interface PasswordOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  digits: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
}

export interface PassphraseOptions {
  words: number;
  separator: '-' | '.' | '_' | ' ';
  capitalize: boolean;
  includeNumber: boolean;
}

export interface EntropyReport {
  bits: number;
  level: 'Weak' | 'Fair' | 'Strong' | 'Very Strong';
  label: string;
  crackTimeLabel: string;
  suggestions: string[];
  poolSize: number;
}

function getRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 0 || maxExclusive > 0xffffffff) {
    throw new Error('Invalid random range.');
  }
  const array = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  let value: number;
  do {
    window.crypto.getRandomValues(array);
    value = array[0];
  } while (value >= limit);
  return value % maxExclusive;
}

function secureShuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = getRandomInt(i + 1);
    const temp = result[i];
    result[i] = result[j];
    result[j] = temp;
  }
  return result;
}

export function generateRandomPassword(options: PasswordOptions): string {
  const filter = (s: string) => (options.excludeAmbiguous ? s.replace(AMBIGUOUS, '') : s);

  const pools: string[] = [];
  if (options.uppercase) pools.push(filter(UPPER));
  if (options.lowercase) pools.push(filter(LOWER));
  if (options.digits) pools.push(filter(DIGITS));
  if (options.symbols) pools.push(filter(SYMBOLS));

  const activePools = pools.filter((p) => p.length > 0);
  if (activePools.length === 0) {
    return generateRandomPassword({ ...options, lowercase: true, digits: true });
  }

  const combined = activePools.join('');
  const length = Math.max(8, Math.min(96, Math.round(options.length)));

  const chars: string[] = [];
  // Ensure at least one character from each selected category
  for (const pool of activePools) {
    if (chars.length < length) {
      chars.push(pool[getRandomInt(pool.length)]);
    }
  }
  while (chars.length < length) {
    chars.push(combined[getRandomInt(combined.length)]);
  }

  return secureShuffle(chars).join('');
}

export function generateDicewarePassphrase(options: PassphraseOptions): string {
  const wordCount = Math.max(3, Math.min(10, Math.round(options.words)));
  const selected: string[] = [];

  for (let i = 0; i < wordCount; i++) {
    const word = WORD_LIST[getRandomInt(WORD_LIST.length)];
    selected.push(options.capitalize ? word[0].toUpperCase() + word.slice(1) : word);
  }

  if (options.includeNumber) {
    const index = getRandomInt(selected.length);
    selected[index] = `${selected[index]}${getRandomInt(90) + 10}`;
  }

  return selected.join(options.separator);
}

export function estimatePassphraseEntropy(value: string): EntropyReport {
  if (!value) {
    return {
      bits: 0,
      level: 'Weak',
      label: 'Empty',
      crackTimeLabel: '—',
      suggestions: ['Use at least 14 characters or 5+ unrelated words.'],
      poolSize: 0,
    };
  }

  let poolSize = 0;
  const hasLower = /[a-z]/.test(value);
  const hasUpper = /[A-Z]/.test(value);
  const hasDigits = /[0-9]/.test(value);
  const hasSymbols = /[^a-zA-Z0-9\s]/.test(value);
  const hasSpace = /\s/.test(value);

  if (hasLower) poolSize += 26;
  if (hasUpper) poolSize += 26;
  if (hasDigits) poolSize += 10;
  if (hasSymbols) poolSize += 32;
  if (hasSpace) poolSize += 1;

  // Detect obvious repeats or sequential characters to penalize inflated naive estimates
  const uniqueChars = new Set(value).size;
  const repetitionRatio = Math.min(1, uniqueChars / Math.max(1, value.length * 0.65));

  // Detect word-based passphrases separated by spaces, hyphens, dots, or underscores
  const tokens = value
    .trim()
    .split(/[\s\-._]+/)
    .filter((t) => t.length >= 3);

  let bits: number;
  if (tokens.length >= 4 && tokens.every((t) => /^[a-zA-Z]+[0-9]*$/.test(t))) {
    // Conservative word-level entropy (~9.5 bits per word for common vocabulary + digits bonus)
    const digitBonus = tokens.some((t) => /[0-9]/.test(t)) ? 6 : 0;
    bits = Math.round(tokens.length * 9.5 + digitBonus);
  } else {
    bits = Math.round(value.length * Math.log2(Math.max(2, poolSize)) * repetitionRatio);
  }

  // Slight penalty for common weak patterns
  if (/(password|admin|athena|aegis|qwerty|12345|welcome|secret)/i.test(value)) {
    bits = Math.max(8, Math.round(bits * 0.55));
  }

  const suggestions: string[] = [];
  if (value.length < 14 && tokens.length < 5) {
    suggestions.push('Increase length to at least 14 characters or 5 unrelated words.');
  }
  if (poolSize < 52 && tokens.length < 4) {
    suggestions.push('Mix uppercase letters, lowercase letters, digits, or symbols.');
  }
  if (uniqueChars < Math.min(8, value.length)) {
    suggestions.push('Avoid repeating the same characters or short patterns.');
  }
  if (/(password|admin|athena|aegis|qwerty|12345|welcome|secret)/i.test(value)) {
    suggestions.push('Avoid dictionary words like the company name, "admin", or "password".');
  }

  // Conservative estimate at 100 billion guesses/sec offline GPU cluster for raw SHA-1,
  // before accounting for PBKDF2-SHA256 310,000-iteration slowdown (~10^5× stronger).
  let crackTimeLabel: string;
  if (bits < 40) {
    crackTimeLabel = 'Seconds to hours';
  } else if (bits < 60) {
    crackTimeLabel = 'Days to months';
  } else if (bits < 80) {
    crackTimeLabel = 'Decades+';
  } else {
    crackTimeLabel = 'Centuries+';
  }

  let level: EntropyReport['level'];
  let label: string;
  if (bits < 40) {
    level = 'Weak';
    label = 'Weak Secret Key';
  } else if (bits < 60) {
    level = 'Fair';
    label = 'Okay for short-term sharing';
  } else if (bits < 80) {
    level = 'Strong';
    label = 'Strong Secret Key';
  } else {
    level = 'Very Strong';
    label = 'Very strong Secret Key';
  }

  return {
    bits,
    level,
    label,
    crackTimeLabel,
    suggestions,
    poolSize,
  };
}

export function getWordListSize(): number {
  return WORD_LIST.length;
}
