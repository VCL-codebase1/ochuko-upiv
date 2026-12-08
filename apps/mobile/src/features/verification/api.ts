import { createOchukoClient, type components } from '@ochuko/api-client';

type VerificationResponse = components['schemas']['PublicVerificationResponse'];

const completedStatuses: ReadonlySet<VerificationResponse['status']> = new Set([
  'verified',
  'suspicious',
  'confirmed_counterfeit',
  'recalled',
  'expired',
  'unregistered',
  'inactive',
  'revoked',
  'invalid_identifier',
]);

export type CheckResult =
  | { kind: 'result'; data: VerificationResponse }
  | { kind: 'unavailable' | 'network' | 'invalid' | 'limited' };

export async function checkCode(
  baseUrl: string,
  code: string,
  signal: AbortSignal,
): Promise<CheckResult> {
  const client = createOchukoClient(baseUrl);
  try {
    const { response, data } = await client.GET('/v1/public/verify/{code}', {
      params: { path: { code } },
      cache: 'no-store',
      signal,
    });
    if (response.status === 429) return { kind: 'limited' };
    if (response.status === 400 || response.status === 422)
      return { kind: 'invalid' };
    if (
      response.status !== 200 ||
      !data ||
      !completedStatuses.has(data.status) ||
      typeof data.statusLabel !== 'string' ||
      !data.statusLabel ||
      typeof data.message !== 'string' ||
      !data.message ||
      typeof data.policyVersion !== 'string' ||
      !data.policyVersion ||
      !Array.isArray(data.limitations) ||
      !data.limitations.every((limitation) => typeof limitation === 'string') ||
      !Number.isFinite(Date.parse(data.checkedAt))
    ) {
      return { kind: 'unavailable' };
    }
    return { kind: 'result', data };
  } catch {
    return { kind: 'network' };
  }
}
