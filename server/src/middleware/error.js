import { ZodError } from 'zod';

export function errorHandler(err, req, res, next) {
  if (err instanceof ZodError) {
    return res.status(400).json({ message: 'Validation failed', errors: err.flatten().fieldErrors });
  }
  if (err.code === 'P2002') return res.status(409).json({ message: `Duplicate value: ${err.meta?.target}` });
  if (err.code === 'P2025') return res.status(404).json({ message: 'Record not found' });
  if (err.status) return res.status(err.status).json({ message: err.message });
  console.error(err);
  res.status(500).json({ message: 'Server error' });
}

export const httpError = (status, message) => Object.assign(new Error(message), { status });
