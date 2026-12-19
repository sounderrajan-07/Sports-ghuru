import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { config } from '../config/index.js';

function requestId(req: Request): string {
  return (req as any).id || 'unknown';
}

/** JSON 404 for unknown routes, instead of Express' HTML default page. */
export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl.split('?')[0]} was not found`,
    },
  });
}

export function errorHandler(err: any, req: Request, res: Response, _next: NextFunction) {
  const id = requestId(req);

  // Never log request bodies here: they routinely contain passwords/tokens.
  const logMeta = {
    requestId: id,
    method: req.method,
    path: req.originalUrl.split('?')[0],
    userId: (req as any).user?.userId,
    code: err?.code,
    status: err?.statusCode || err?.status,
  };
  if (config.isProduction) {
    console.error('[API Error]', JSON.stringify(logMeta), err?.stack || err?.message);
  } else {
    console.error('[API Error]', logMeta, err);
  }

  if (res.headersSent) return;

  // Validation errors are safe to expose: they describe the caller's own input.
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request data',
        requestId: id,
        details: err.issues.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        })),
      },
    });
  }

  // Body parser failures (malformed JSON, oversized payloads).
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large', requestId: id },
    });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      error: { code: 'MALFORMED_JSON', message: 'Request body is not valid JSON', requestId: id },
    });
  }

  // Prisma: map known failure modes to correct status codes without leaking SQL.
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2028' || err.code === 'P2034') {
      return res.status(503).json({
        success: false,
        error: {
          code: 'DATABASE_BUSY',
          message: 'The database is busy. Please retry in a moment.',
          requestId: id,
        },
      });
    }
    if (err.code === 'P2002') {
      return res.status(409).json({
        success: false,
        error: { code: 'DUPLICATE_RECORD', message: 'A record with these details already exists', requestId: id },
      });
    }
    if (err.code === 'P2025') {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'The requested record was not found', requestId: id },
      });
    }
    if (err.code === 'P2003') {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_REFERENCE', message: 'A referenced record does not exist', requestId: id },
      });
    }
    return res.status(400).json({
      success: false,
      error: { code: 'DATABASE_REQUEST_FAILED', message: 'The request could not be completed', requestId: id },
    });
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Invalid request data', requestId: id },
    });
  }

  const statusCode = Number(err?.statusCode) || 500;

  // 5xx: never echo internal messages (SQL, file paths, stack hints) to clients.
  if (statusCode >= 500) {
    return res.status(statusCode).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred. Please try again or contact support with the request id.',
        requestId: id,
      },
    });
  }

  return res.status(statusCode).json({
    success: false,
    error: {
      code: err?.code || 'REQUEST_FAILED',
      message: err?.message || 'Request failed',
      requestId: id,
    },
  });
}
