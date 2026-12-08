import { createHmac, randomBytes } from 'node:crypto';

export interface ResolvedIdentifier {
  scheme: string;
  opaqueToken: Uint8Array;
}

export interface IdentifierScheme {
  parse(scannedValue: string): ResolvedIdentifier | undefined;
}

export interface SigningBoundary {
  readonly keyId: string;
  sign(message: Uint8Array): Promise<Uint8Array>;
}

export function createOpaqueToken(): Buffer {
  return randomBytes(24);
}

export function digestOpaqueToken(token: Uint8Array, key: Uint8Array): Buffer {
  if (key.byteLength < 32)
    throw new Error('A digest key must contain at least 32 bytes');
  return createHmac('sha256', key).update(token).digest();
}
