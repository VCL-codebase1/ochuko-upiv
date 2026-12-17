import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { z } from 'zod';
import { canAccessOrganization, type VerifiedMembership } from './access';

const PERMISSION = Symbol('Organization permission');
export const MEMBERSHIP_RESOLVER = Symbol('Authenticated membership resolver');

export interface MembershipResolver {
  /** Verify token and session server-side and load membership of the selected organization. */
  resolve(
    accessToken: string,
    organizationId: string,
  ): Promise<VerifiedMembership | undefined>;
}

export const RequireOrganizationPermission = (permission: string) =>
  SetMetadata(PERMISSION, permission);

@Injectable()
export class OrganizationAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(MEMBERSHIP_RESOLVER)
    private readonly memberships: MembershipResolver,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const accessToken = /^Bearer ([^\s]+)$/i.exec(
      request.headers.authorization ?? '',
    )?.[1];
    if (!accessToken) throw new UnauthorizedException();

    const organizationId = request.params.organizationId;
    const permission = this.reflector.getAllAndOverride<string>(PERMISSION, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!permission) throw new ForbiddenException();
    if (
      typeof organizationId !== 'string' ||
      !z.uuid().safeParse(organizationId).success
    )
      throw new BadRequestException();

    const membership = await this.memberships.resolve(
      accessToken,
      organizationId,
    );
    if (!membership) throw new UnauthorizedException();
    if (!canAccessOrganization(membership, permission, organizationId))
      throw new ForbiddenException();
    return true;
  }
}
