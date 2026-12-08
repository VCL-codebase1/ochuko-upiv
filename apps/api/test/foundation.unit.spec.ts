import { generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { canAccessOrganization } from '../src/modules/identity/access';
import { verifyEd25519 } from '../src/security/ed25519';
import {
  createOpaqueToken,
  digestOpaqueToken,
} from '../src/security/identifier';
import { readConfig } from '../src/config/config';

describe('trust primitives', () => {
  it('separates identifiers and digest key versions', () => {
    const token = createOpaqueToken();
    const key = randomBytes(32);
    expect(token).toHaveLength(24);
    expect(createOpaqueToken()).not.toEqual(token);
    expect(digestOpaqueToken(token, key)).toHaveLength(32);
    expect(digestOpaqueToken(token, key)).toEqual(
      digestOpaqueToken(token, key),
    );
    expect(digestOpaqueToken(token, key)).not.toEqual(
      digestOpaqueToken(token, randomBytes(32)),
    );
    expect(() => digestOpaqueToken(token, Buffer.alloc(8))).toThrow();
  });

  it('verifies Ed25519 bytes and rejects tampering or the wrong key', () => {
    const { privateKey, publicKey } = generateKeyPairSync('ed25519');
    const wrongKey = generateKeyPairSync('ed25519').publicKey;
    const message = Buffer.from('fixture');
    const signature = sign(null, message, privateKey);
    expect(verifyEd25519(message, signature, publicKey)).toBe(true);
    expect(verifyEd25519(Buffer.from('changed'), signature, publicKey)).toBe(
      false,
    );
    expect(verifyEd25519(message, signature, wrongKey)).toBe(false);
    expect(verifyEd25519(message, signature.subarray(0, 63), publicKey)).toBe(
      false,
    );
    expect(verifyEd25519(message, signature, privateKey)).toBe(false);
  });

  it('requires an active membership, matching organization and permission', () => {
    const member = {
      principalId: 'actor',
      active: true,
      organizationId: 'org-a',
      permissions: new Set(['products:read']),
    };
    expect(canAccessOrganization(member, 'products:read', 'org-a')).toBe(true);
    expect(canAccessOrganization(member, 'products:read', 'org-b')).toBe(false);
    expect(canAccessOrganization(member, 'products:write', 'org-a')).toBe(
      false,
    );
    expect(
      canAccessOrganization(
        { ...member, active: false },
        'products:read',
        'org-a',
      ),
    ).toBe(false);
  });

  it('reports invalid config fields without echoing environment values', () => {
    expect(() =>
      readConfig({ DATABASE_URL: 'invalid-sensitive-value' }),
    ).toThrow('Invalid API configuration: DATABASE_URL');
    expect(() =>
      readConfig({
        DATABASE_URL: 'postgres://runtime@localhost/db',
        NODE_ENV: 'production',
      }),
    ).toThrow('ochuko_app');
  });
});
