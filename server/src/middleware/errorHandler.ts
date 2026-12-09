import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ error: 'Requested resource not found.' });
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation failed.',
      details: err.errors.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res.status(409).json({ error: 'A record with that unique value already exists.' });
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({ error: 'Record not found.' });
      return;
    }
    if (err.code === 'P1001' || err.code === 'P1002' || err.code === 'P1017') {
      res.status(503).json({
        error: 'Database service is temporarily unavailable. Please try again shortly.',
      });
      return;
    }
  }

  if (
    err instanceof Prisma.PrismaClientInitializationError ||
    err instanceof Prisma.PrismaClientRustPanicError ||
    err instanceof Prisma.PrismaClientUnknownRequestError
  ) {
    console.error('[errorHandler] Database unavailable:', err.name);
    res.status(503).json({
      error: 'Database service is temporarily unavailable. Please try again shortly.',
    });
    return;
  }

  if (err instanceof Error && err.message === 'Origin not allowed by CORS policy') {
    res.status(403).json({ error: 'Origin not permitted.' });
    return;
  }

  console.error('[errorHandler] Unhandled error:', err);
  res.status(500).json({ error: 'An internal server error occurred.' });
}
