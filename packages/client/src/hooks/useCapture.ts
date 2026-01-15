/**
 * Hook for capture orchestration.
 */

import type { CaptureContext } from '@souple/shared';
import { useCallback, useState } from 'preact/hooks';
import { CaptureContextBuilder, type CaptureOptions } from '../capture/index.js';

export interface CaptureState {
  isCapturing: boolean;
  lastCapture: CaptureContext | null;
  error: string | null;
}

export interface UseCaptureOptions extends CaptureOptions {
  serverUrl?: string;
  onCaptureComplete?: (context: CaptureContext) => void;
  onCaptureError?: (error: Error) => void;
}

const DEFAULT_SERVER_URL = 'http://localhost:3100';

/**
 * Hook for capturing element context and sending to server.
 */
export function useCapture(options: UseCaptureOptions = {}) {
  const {
    serverUrl = DEFAULT_SERVER_URL,
    onCaptureComplete,
    onCaptureError,
    ...captureOptions
  } = options;

  const [state, setState] = useState<CaptureState>({
    isCapturing: false,
    lastCapture: null,
    error: null,
  });

  const [builder] = useState(() => new CaptureContextBuilder());

  const capture = useCallback(
    async (element: HTMLElement, instruction: string) => {
      setState((prev) => ({ ...prev, isCapturing: true, error: null }));

      try {
        const context = await builder.build(element, instruction, captureOptions);

        const response = await fetch(`${serverUrl}/api/capture`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(context),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.error ?? `Server error: ${response.status}`);
        }

        const result = await response.json();

        if (result.candidates) {
          context.candidates = result.candidates;
        }

        setState({
          isCapturing: false,
          lastCapture: context,
          error: null,
        });

        onCaptureComplete?.(context);
        return context;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Capture failed';

        setState((prev) => ({
          ...prev,
          isCapturing: false,
          error: errorMessage,
        }));

        onCaptureError?.(error instanceof Error ? error : new Error(errorMessage));
        throw error;
      }
    },
    [builder, serverUrl, captureOptions, onCaptureComplete, onCaptureError]
  );

  const captureLocal = useCallback(
    async (element: HTMLElement, instruction: string) => {
      setState((prev) => ({ ...prev, isCapturing: true, error: null }));

      try {
        const context = await builder.build(element, instruction, captureOptions);

        setState({
          isCapturing: false,
          lastCapture: context,
          error: null,
        });

        onCaptureComplete?.(context);
        return context;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Capture failed';

        setState((prev) => ({
          ...prev,
          isCapturing: false,
          error: errorMessage,
        }));

        onCaptureError?.(error instanceof Error ? error : new Error(errorMessage));
        throw error;
      }
    },
    [builder, captureOptions, onCaptureComplete, onCaptureError]
  );

  const clearCapture = useCallback(() => {
    setState({
      isCapturing: false,
      lastCapture: null,
      error: null,
    });
  }, []);

  return {
    ...state,
    capture,
    captureLocal,
    clearCapture,
    builder,
  };
}
