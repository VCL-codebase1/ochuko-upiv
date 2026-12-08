import { verify, type KeyObject } from 'node:crypto';

export function verifyEd25519(
  message: Uint8Array,
  signature: Uint8Array,
  publicKey: KeyObject,
): boolean {
  return (
    publicKey.type === 'public' &&
    publicKey.asymmetricKeyType === 'ed25519' &&
    signature.byteLength === 64 &&
    verify(null, message, publicKey, signature)
  );
}
