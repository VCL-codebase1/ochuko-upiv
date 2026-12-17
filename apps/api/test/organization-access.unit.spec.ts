import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { OrganizationAccessGuard } from '../src/modules/identity/organization-access.guard';

const org = '33333333-3333-4333-8333-333333333333';
const member = {
  principalId: 'actor',
  organizationId: org,
  active: true,
  permissions: new Set(['fixture:read']),
};

function fixture(authorization: string | undefined) {
  const reflector = new Reflector();
  jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue('fixture:read');
  const context = {
    switchToHttp: () => ({
      getRequest: () => ({
        headers: { authorization },
        params: { organizationId: org },
      }),
    }),
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext;
  const resolve = jest.fn<
    Promise<typeof member | undefined>,
    [string, string]
  >();
  return {
    context,
    resolve,
    guard: new OrganizationAccessGuard(reflector, { resolve }),
  };
}

it('requires authentication without querying membership when credentials are missing', async () => {
  const { context, resolve, guard } = fixture(undefined);
  await expect(guard.canActivate(context)).rejects.toMatchObject({
    status: 401,
  });
  expect(resolve).not.toHaveBeenCalled();
});

it('rejects an invalid session and an authenticated membership from another organization', async () => {
  const { context, resolve, guard } = fixture('Bearer fixture');
  resolve.mockResolvedValueOnce(undefined);
  await expect(guard.canActivate(context)).rejects.toMatchObject({
    status: 401,
  });
  resolve.mockResolvedValueOnce({
    ...member,
    organizationId: '44444444-4444-4444-8444-444444444444',
  });
  await expect(guard.canActivate(context)).rejects.toMatchObject({
    status: 403,
  });
});

it('allows only the matching active membership with the required permission', async () => {
  const { context, resolve, guard } = fixture('Bearer fixture');
  resolve.mockResolvedValueOnce(member);
  await expect(guard.canActivate(context)).resolves.toBe(true);
  expect(resolve).toHaveBeenCalledWith('fixture', org);
});
