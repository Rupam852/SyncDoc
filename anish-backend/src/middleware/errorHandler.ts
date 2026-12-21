import { Request, Response, NextFunction } from 'express';

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.originalUrl} does not exist`,
  });
}

export function errorHandler(
  err: Error & { statusCode?: number; name?: string },
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error('[API Error]', err);

  if (err.name === 'ValidationError' || err.name === 'CastError') {
    res.status(400).json({
      error: 'Validation Error',
      message: err.message,
    });
    return;
  }

  const status = err.statusCode || 500;
  res.status(status).json({
    error: status >= 500 ? 'Internal Server Error' : 'Request Error',
    message: err.message || 'An unexpected error occurred',
  });
}

// Error Middleware: maps operational and unexpected errors to JSON responses.
