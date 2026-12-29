import type { KdfProfileId } from '../lib/crypto';

export type ActiveView = 'workbench' | 'generator' | 'inspector' | 'guide';

export type WorkbenchMode = 'encrypt' | 'decrypt';

export interface SessionLogEntry {
  id: string;
  timestamp: string;
  action: 'Encrypted' | 'Decrypted' | 'Generated' | 'Inspected' | 'Cleared';
  reference: string;
  detail: string;
  status: 'Verified' | 'Completed' | 'Failed';
}

export interface GeneratorHandoff {
  target: 'secret' | 'passphrase';
  value: string;
  nonce: number;
}

export interface WorkspacePreferences {
  kdfProfile: KdfProfileId;
  autoClearMinutes: number; // 0 = disabled
}
