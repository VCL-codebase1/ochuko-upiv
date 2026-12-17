import { randomUUID } from 'node:crypto';
import { STATUS_CODES } from 'node:http';
import {
  Catch,
  HttpException,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Request, Response, NextFunction } from 'express';

export function observeRequest(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const correlationId = randomUUID();
  const start = performance.now();
  res.setHeader('X-Correlation-Id', correlationId);
  res.setHeader('Cache-Control', 'no-store');
  res.on('finish', () => {
    console.log(
      JSON.stringify({
        event: 'http_request',
        correlationId,
        method: req.method,
        status: res.statusCode,
        durationMs: Math.round(performance.now() - start),
      }),
    );
  });
  next();
}

@Catch()
export class ProblemFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    if (response.headersSent) return;
    let status = error instanceof HttpException ? error.getStatus() : 500;
    // Express body-parser raises status-bearing errors for oversized payloads.
    if (!(error instanceof HttpException)) {
      const candidate =
        typeof error === 'object' && error !== null && 'status' in error
          ? error.status
          : typeof error === 'object' && error !== null && 'statusCode' in error
            ? error.statusCode
            : undefined;
      if (
        typeof candidate === 'number' &&
        Number.isInteger(candidate) &&
        candidate >= 400 &&
        candidate <= 599
      )
        status = candidate;
    }
    // Express raises URIError on malformed percent-encoded route parameters.
    if (error instanceof URIError) status = 400;
    const title = STATUS_CODES[status] ?? 'Request failed';
    const codes: Record<number, string> = {
      400: 'invalid_request',
      404: 'not_found',
      429: 'rate_limited',
      503: 'verification_unavailable',
    };
    if (status === 429 && !response.hasHeader('Retry-After'))
      response.setHeader('Retry-After', '60');
    response
      .status(status)
      .type('application/problem+json')
      .json({
        title,
        status,
        code: codes[status] ?? 'request_failed',
        correlationId: String(response.getHeader('X-Correlation-Id')),
      });
  }
}
