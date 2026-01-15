/**
 * Hook for element selection with hover highlighting.
 */

import { useCallback, useEffect, useRef, useState } from 'preact/hooks';

export interface ElementSelectState {
  hoveredElement: HTMLElement | null;
  selectedElement: HTMLElement | null;
  isSelecting: boolean;
}

export interface UseElementSelectOptions {
  onSelect?: (element: HTMLElement) => void;
  excludeSelector?: string;
}

/**
 * Hook for interactive element selection.
 */
export function useElementSelect(options: UseElementSelectOptions = {}) {
  const { onSelect, excludeSelector = '.souple-overlay, .souple-inspector' } =
    options;

  const [state, setState] = useState<ElementSelectState>({
    hoveredElement: null,
    selectedElement: null,
    isSelecting: false,
  });

  const isSelectingRef = useRef(false);

  const startSelecting = useCallback(() => {
    isSelectingRef.current = true;
    setState((prev) => ({ ...prev, isSelecting: true, hoveredElement: null }));
  }, []);

  const stopSelecting = useCallback(() => {
    isSelectingRef.current = false;
    setState((prev) => ({ ...prev, isSelecting: false, hoveredElement: null }));
  }, []);

  const clearSelection = useCallback(() => {
    setState((prev) => ({ ...prev, selectedElement: null }));
  }, []);

  useEffect(() => {
    if (!state.isSelecting) return;

    const handleMouseMove = (event: MouseEvent) => {
      if (!isSelectingRef.current) return;

      const target = event.target as HTMLElement;

      if (target.closest(excludeSelector)) {
        return;
      }

      setState((prev) => {
        if (prev.hoveredElement === target) return prev;
        return { ...prev, hoveredElement: target };
      });
    };

    const handleClick = (event: MouseEvent) => {
      if (!isSelectingRef.current) return;

      event.preventDefault();
      event.stopPropagation();

      const target = event.target as HTMLElement;

      if (target.closest(excludeSelector)) {
        return;
      }

      setState((prev) => ({
        ...prev,
        selectedElement: target,
        isSelecting: false,
        hoveredElement: null,
      }));

      isSelectingRef.current = false;
      onSelect?.(target);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        stopSelecting();
      }
    };

    document.addEventListener('mousemove', handleMouseMove, true);
    document.addEventListener('click', handleClick, true);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove, true);
      document.removeEventListener('click', handleClick, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [state.isSelecting, excludeSelector, onSelect, stopSelecting]);

  return {
    ...state,
    startSelecting,
    stopSelecting,
    clearSelection,
  };
}
