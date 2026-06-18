/** Typed application errors mapped to HTTP responses by the error handler. */

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const badRequest = (msg: string, details?: unknown) =>
  new AppError(400, 'BAD_REQUEST', msg, details);
export const unauthorized = (msg = 'Nicht authentifiziert') =>
  new AppError(401, 'UNAUTHORIZED', msg);
export const forbidden = (msg = 'Kein Zugriff') => new AppError(403, 'FORBIDDEN', msg);
export const notFound = (msg = 'Nicht gefunden') => new AppError(404, 'NOT_FOUND', msg);
export const conflict = (msg: string) => new AppError(409, 'CONFLICT', msg);
export const tooManyRequests = (msg = 'Zu viele Anfragen') =>
  new AppError(429, 'RATE_LIMITED', msg);
export const featureLocked = (feature: string) =>
  new AppError(402, 'FEATURE_LOCKED', `Funktion „${feature}" ist in Ihrem Tarif nicht enthalten.`);
