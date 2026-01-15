/**
 * Overlay component for element highlighting.
 */

import { useMemo } from 'preact/hooks';

export interface OverlayProps {
  element: HTMLElement | null;
  color?: string;
  label?: string;
}

/**
 * Renders a highlight overlay around a target element.
 */
export function Overlay({ element, color = 'rgba(59, 130, 246, 0.3)', label }: OverlayProps) {
  const style = useMemo(() => {
    if (!element) return null;

    const rect = element.getBoundingClientRect();

    return {
      position: 'fixed' as const,
      left: `${rect.left}px`,
      top: `${rect.top}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
      backgroundColor: color,
      border: `2px solid ${color.replace('0.3', '0.8')}`,
      pointerEvents: 'none' as const,
      zIndex: 999998,
      boxSizing: 'border-box' as const,
    };
  }, [element, color]);

  const labelStyle = useMemo(
    () => ({
      position: 'absolute' as const,
      top: '-24px',
      left: '0',
      backgroundColor: color.replace('0.3', '0.9'),
      color: 'white',
      padding: '2px 8px',
      fontSize: '12px',
      fontFamily: 'monospace',
      borderRadius: '4px 4px 0 0',
      whiteSpace: 'nowrap' as const,
    }),
    [color]
  );

  if (!element || !style) {
    return null;
  }

  return (
    <div class="souple-overlay" style={style}>
      {label && <div style={labelStyle}>{label}</div>}
    </div>
  );
}

/**
 * Multiple overlays for showing element hierarchy.
 */
export interface MultiOverlayProps {
  elements: Array<{
    element: HTMLElement;
    color?: string;
    label?: string;
  }>;
}

export function MultiOverlay({ elements }: MultiOverlayProps) {
  return (
    <>
      {elements.map((item, index) => (
        <Overlay key={index} element={item.element} color={item.color} label={item.label} />
      ))}
    </>
  );
}
