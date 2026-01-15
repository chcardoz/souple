/**
 * Main Inspector component that orchestrates the capture UI.
 */

import type { CaptureContext } from '@souple/shared';
import { useCallback, useState } from 'preact/hooks';
import { useCapture } from '../hooks/useCapture.js';
import { useElementSelect } from '../hooks/useElementSelect.js';
import { NaturalInput, Suggestions } from './NaturalInput.js';
import { Overlay } from './Overlay.js';
import { PropertyPanel } from './PropertyPanel.js';

export interface InspectorProps {
  serverUrl?: string;
  onCapture?: (context: CaptureContext) => void;
  onError?: (error: Error) => void;
  suggestions?: string[];
}

type InspectorMode = 'idle' | 'selecting' | 'selected' | 'capturing';

const DEFAULT_SUGGESTIONS = [
  'Make it larger',
  'Change the color',
  'Add padding',
  'Center this',
  'Make it rounded',
];

const instructionStyle: Record<string, string | number> = {
  position: 'fixed',
  top: '50%',
  left: '50%',
  transform: 'translate(-50%, -50%)',
  backgroundColor: 'rgba(0, 0, 0, 0.8)',
  color: 'white',
  padding: '16px 24px',
  borderRadius: '8px',
  fontSize: '14px',
  fontFamily: 'system-ui, -apple-system, sans-serif',
  zIndex: 999997,
  textAlign: 'center',
};

/**
 * Main inspector component for element capture workflow.
 */
export function Inspector({
  serverUrl,
  onCapture,
  onError,
  suggestions = DEFAULT_SUGGESTIONS,
}: InspectorProps) {
  const [mode, setMode] = useState<InspectorMode>('idle');
  const [_captureContext, setCaptureContext] = useState<CaptureContext | null>(null);

  const handleSelect = useCallback((_element: HTMLElement) => {
    setMode('selected');
  }, []);

  const {
    hoveredElement,
    selectedElement,
    isSelecting,
    startSelecting,
    stopSelecting,
    clearSelection,
  } = useElementSelect({ onSelect: handleSelect });

  const handleCaptureComplete = useCallback(
    (context: CaptureContext) => {
      setCaptureContext(context);
      setMode('idle');
      clearSelection();
      onCapture?.(context);
    },
    [clearSelection, onCapture]
  );

  const handleCaptureError = useCallback(
    (error: Error) => {
      setMode('selected');
      onError?.(error);
    },
    [onError]
  );

  const { capture, isCapturing, error } = useCapture({
    serverUrl,
    onCaptureComplete: handleCaptureComplete,
    onCaptureError: handleCaptureError,
  });

  const handleInstructionSubmit = useCallback(
    async (instruction: string) => {
      if (!selectedElement) return;

      setMode('capturing');
      await capture(selectedElement, instruction);
    },
    [selectedElement, capture]
  );

  const handleStart = useCallback(() => {
    setMode('selecting');
    startSelecting();
  }, [startSelecting]);

  const handleCancel = useCallback(() => {
    setMode('idle');
    stopSelecting();
    clearSelection();
  }, [stopSelecting, clearSelection]);

  const handleSuggestionSelect = useCallback(
    (suggestion: string) => {
      handleInstructionSubmit(suggestion);
    },
    [handleInstructionSubmit]
  );

  const selectorResult = selectedElement
    ? (() => {
        try {
          const { CaptureContextBuilder } = require('../capture/index.js');
          const builder = new CaptureContextBuilder();
          return builder.getSelectorEngine().select(selectedElement);
        } catch {
          return null;
        }
      })()
    : null;

  return (
    <div class="souple-inspector">
      {mode === 'idle' && (
        <button
          type="button"
          onClick={handleStart}
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            backgroundColor: '#3b82f6',
            color: 'white',
            border: 'none',
            borderRadius: '50%',
            width: '56px',
            height: '56px',
            fontSize: '24px',
            cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(59, 130, 246, 0.4)',
            zIndex: 999999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          ✦
        </button>
      )}

      {isSelecting && (
        <>
          <Overlay
            element={hoveredElement}
            color="rgba(59, 130, 246, 0.3)"
            label={hoveredElement?.tagName.toLowerCase()}
          />
          <div style={instructionStyle}>
            Click an element to select it
            <br />
            <span style={{ fontSize: '12px', color: '#8b8b9a' }}>Press Escape to cancel</span>
          </div>
        </>
      )}

      {mode === 'selected' && selectedElement && (
        <>
          <Overlay element={selectedElement} color="rgba(34, 197, 94, 0.3)" label="Selected" />

          {selectorResult && (
            <PropertyPanel
              selector={selectorResult}
              styles={null}
              component={null}
              onClose={handleCancel}
            />
          )}

          <NaturalInput
            onSubmit={handleInstructionSubmit}
            isLoading={isCapturing}
            placeholder="What would you like to change?"
          />

          <div
            style={{
              position: 'fixed',
              bottom: '90px',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 999999,
            }}
          >
            <Suggestions suggestions={suggestions} onSelect={handleSuggestionSelect} />
          </div>

          {error && (
            <div
              style={{
                position: 'fixed',
                bottom: '160px',
                left: '50%',
                transform: 'translateX(-50%)',
                backgroundColor: '#dc2626',
                color: 'white',
                padding: '8px 16px',
                borderRadius: '8px',
                fontSize: '13px',
                zIndex: 999999,
              }}
            >
              {error}
            </div>
          )}
        </>
      )}

      {mode === 'capturing' && (
        <div style={instructionStyle}>
          <span
            style={{
              display: 'inline-block',
              width: '20px',
              height: '20px',
              border: '2px solid #ffffff',
              borderTopColor: 'transparent',
              borderRadius: '50%',
              animation: 'souple-spin 0.8s linear infinite',
              marginRight: '12px',
            }}
          />
          Applying changes...
          <style>{`@keyframes souple-spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      )}
    </div>
  );
}
