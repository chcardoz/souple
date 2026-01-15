/**
 * Streaming HTTP proxy with HTML injection.
 */

import type { IncomingMessage } from 'node:http';
import type { RequestHandler, Response } from 'express';
import { createProxyMiddleware, type Options as ProxyOptions } from 'http-proxy-middleware';
import { type InjectorOptions, injectIntoHtml, isHtmlContent } from './injector.js';

/**
 * Get MIME type from file extension.
 */
function getMimeTypeFromPath(path: string): string | undefined {
  // Remove query string and hash for extension detection
  const pathWithoutQuery = path.split('?')[0]?.split('#')[0] || '';
  
  if (pathWithoutQuery.endsWith('.js') || pathWithoutQuery.endsWith('.mjs')) {
    return 'application/javascript';
  }
  if (pathWithoutQuery.endsWith('.ts') || pathWithoutQuery.endsWith('.tsx')) {
    return 'application/javascript';
  }
  if (pathWithoutQuery.endsWith('.json')) {
    return 'application/json';
  }
  if (pathWithoutQuery.endsWith('.css')) {
    return 'text/css';
  }
  return undefined;
}

/**
 * Determine content type from response headers or infer from path.
 * Only infers for JavaScript/JSON/CSS files, not TypeScript files (which Vite transforms).
 */
function determineContentType(
  headers: Record<string, string | string[] | undefined>,
  url: string | undefined,
): string | undefined {
  const contentType = headers['content-type'];
  // If content-type exists and is non-empty, use it
  if (contentType && typeof contentType === 'string' && contentType.trim() !== '') {
    return contentType;
  }
  
  // Only infer for files that browsers can directly execute (JS, JSON, CSS)
  // Never infer for TS/TSX as Vite transforms them and must set content-type
  const isTypeScript = url?.match(/\.(ts|tsx)(\?|$|#)/);
  if (isTypeScript) {
    // For TypeScript files, trust Vite - don't infer
    return undefined;
  }
  
  // For other files, infer from extension if content-type is completely missing
  return getMimeTypeFromPath(url || '');
}

/**
 * Copy response headers to Express response, excluding certain headers.
 */
function copyHeaders(
  sourceHeaders: Record<string, string | string[] | undefined>,
  target: Response,
  excludeContentType: boolean = false,
): void {
  for (const [key, value] of Object.entries(sourceHeaders)) {
    const lowerKey = key.toLowerCase();
    if (lowerKey === 'content-length' || lowerKey === 'content-encoding') {
      continue;
    }
    if (excludeContentType && lowerKey === 'content-type') {
      continue;
    }
    if (value) {
      target.setHeader(key, value);
    }
  }
}

/**
 * Handle HTML content by injecting script and sending response.
 */
function handleHtmlContent(
  proxyRes: IncomingMessage,
  expressRes: Response,
  injectorOptions: InjectorOptions,
  contentType: string | undefined,
): void {
  let body = '';

  proxyRes.on('data', (chunk: Buffer) => {
    body += chunk.toString();
  });

  proxyRes.on('end', () => {
    const injected = injectIntoHtml(body, injectorOptions);
    expressRes.setHeader('content-length', Buffer.byteLength(injected));
    if (contentType) {
      expressRes.setHeader('content-type', contentType);
    }
    expressRes.end(injected);
  });
}

/**
 * Handle non-HTML content by piping response.
 */
function handleNonHtmlContent(
  proxyRes: IncomingMessage,
  expressRes: Response,
): void {
  proxyRes.pipe(expressRes);
}

export interface ProxyConfig {
  target: string;
  serverUrl: string;
  clientScriptUrl: string;
  changeOrigin?: boolean;
  ws?: boolean;
}

/**
 * Create proxy middleware with HTML injection.
 */
export function createProxy(config: ProxyConfig): RequestHandler {
  const { target, serverUrl, clientScriptUrl, changeOrigin = true, ws = true } = config;

  const injectorOptions: InjectorOptions = {
    scriptUrl: clientScriptUrl,
    serverUrl,
  };

  const proxyOptions: ProxyOptions = {
    target,
    changeOrigin,
    ws,
    selfHandleResponse: true,
    on: {
      proxyRes: (proxyRes, req, res) => {
        const expressRes = res as Response;
        const originalContentType = proxyRes.headers['content-type'];
        const contentType = determineContentType(proxyRes.headers, req.url);

        // Exclude content-type from copying only if we're going to set our own
        const isEmptyContentType =
          !originalContentType ||
          (typeof originalContentType === 'string' && originalContentType.trim() === '');
        const shouldSetContentType = Boolean(contentType && isEmptyContentType);
        copyHeaders(proxyRes.headers, expressRes, shouldSetContentType);

        // Set content-type only if we determined one and original was missing/empty
        if (shouldSetContentType && contentType) {
          expressRes.setHeader('content-type', contentType);
        }

        if (isHtmlContent(contentType)) {
          handleHtmlContent(proxyRes, expressRes, injectorOptions, contentType);
        } else {
          handleNonHtmlContent(proxyRes, expressRes);
        }
      },
      error: (err, _req, res) => {
        console.error('Proxy error:', err.message);
        const expressRes = res as Response;
        if (!expressRes.headersSent) {
          expressRes.status(502).json({ error: 'Proxy error', message: err.message });
        }
      },
    },
  };

  return createProxyMiddleware(proxyOptions);
}

/**
 * Create a basic proxy without injection.
 */
export function createBasicProxy(target: string): RequestHandler {
  return createProxyMiddleware({
    target,
    changeOrigin: true,
    ws: true,
  });
}
