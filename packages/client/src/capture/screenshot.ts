/**
 * Screenshot capture using modern-screenshot.
 */

import { domToBlob } from 'modern-screenshot';

export interface ScreenshotOptions {
  quality?: number;
  maxWidth?: number;
  scale?: number;
}

const DEFAULT_OPTIONS: Required<ScreenshotOptions> = {
  quality: 0.8,
  maxWidth: 1200,
  scale: 1.5,
};

/**
 * Capture a screenshot of an element as a WebP base64 string.
 */
export async function captureScreenshot(
  element: HTMLElement,
  options: ScreenshotOptions = {}
): Promise<string> {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  const scale = typeof window !== 'undefined' && window.devicePixelRatio > 2 ? opts.scale : 1;
  const width = Math.min(element.offsetWidth, opts.maxWidth);

  const blob = await domToBlob(element, {
    scale,
    width,
    quality: opts.quality,
    type: 'image/webp',
    filter: (node) => {
      if (node instanceof HTMLElement) {
        return !node.classList.contains('souple-overlay');
      }
      return true;
    },
  });

  return blobToBase64(blob);
}

/**
 * Convert a Blob to a base64 data URL.
 */
async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Failed to convert blob to base64'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Capture a screenshot of the visible viewport area around an element.
 */
export async function captureViewportScreenshot(
  element: HTMLElement,
  padding = 50
): Promise<string> {
  const rect = element.getBoundingClientRect();

  const captureArea = document.createElement('div');
  captureArea.style.cssText = `
    position: fixed;
    left: ${Math.max(0, rect.left - padding)}px;
    top: ${Math.max(0, rect.top - padding)}px;
    width: ${rect.width + padding * 2}px;
    height: ${rect.height + padding * 2}px;
    pointer-events: none;
    z-index: -1;
  `;

  document.body.appendChild(captureArea);

  try {
    return await captureScreenshot(element);
  } finally {
    captureArea.remove();
  }
}
