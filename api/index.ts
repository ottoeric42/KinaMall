import type { IncomingMessage, ServerResponse } from 'node:http';
import app from '../server.ts';

/**
 * Vercel Serverless Function entrypoint for all KinaMall `/api/*` endpoints.
 * Restores the original `/api/<subpath>` URL when rewritten via `vercel.json`
 * (`/api/index?__path=<subpath>`) while preserving query params, headers, and method.
 */
export default function handler(req: IncomingMessage, res: ServerResponse) {
  const rawUrl = req.url || '/api/health';

  try {
    const parsed = new URL(rawUrl, 'http://localhost');
    if (parsed.pathname === '/api/index' || parsed.pathname === '/api/index.ts') {
      const subPath = (parsed.searchParams.get('__path') || '').replace(/^\/+/, '');
      parsed.searchParams.delete('__path');
      const targetPath = subPath ? `/api/${subPath}` : '/api/health';
      const qs = parsed.searchParams.toString();
      req.url = qs ? `${targetPath}?${qs}` : targetPath;
    }
  } catch {
    // Keep original req.url if parsing fails
  }

  return app(req, res);
}
