/**
 * Natural language input component for instructions.
 */

import { useCallback, useEffect, useRef, useState } from 'preact/hooks';

export interface NaturalInputProps {
  onSubmit: (instruction: string) => void;
  placeholder?: string;
  isLoading?: boolean;
  disabled?: boolean;
}

const containerStyle: Record<string, string | number> = {
  position: 'fixed',
  bottom: '24px',
  left: '50%',
  transform: 'translateX(-50%)',
  width: '90%',
  maxWidth: '600px',
  zIndex: 999999,
};

const inputContainerStyle: Record<string, string | number> = {
  display: 'flex',
  alignItems: 'center',
  backgroundColor: '#1a1a2e',
  borderRadius: '12px',
  boxShadow: '0 4px 20px rgba(0, 0, 0, 0.3)',
  padding: '4px',
};

const inputStyle: Record<string, string | number> = {
  flex: 1,
  backgroundColor: 'transparent',
  border: 'none',
  color: '#e0e0e0',
  fontSize: '15px',
  padding: '14px 16px',
  outline: 'none',
  fontFamily: 'system-ui, -apple-system, sans-serif',
};

const buttonStyle: Record<string, string | number> = {
  backgroundColor: '#3b82f6',
  color: 'white',
  border: 'none',
  borderRadius: '8px',
  padding: '12px 20px',
  fontSize: '14px',
  fontWeight: 600,
  cursor: 'pointer',
  marginRight: '4px',
  transition: 'background-color 0.2s',
};

const disabledButtonStyle: Record<string, string | number> = {
  ...buttonStyle,
  backgroundColor: '#4b5563',
  cursor: 'not-allowed',
};

const loadingStyle: Record<string, string | number> = {
  display: 'inline-block',
  width: '16px',
  height: '16px',
  border: '2px solid #ffffff',
  borderTopColor: 'transparent',
  borderRadius: '50%',
  animation: 'souple-spin 0.8s linear infinite',
};

/**
 * Input component for natural language instructions.
 */
export function NaturalInput({
  onSubmit,
  placeholder = 'Describe what you want to change...',
  isLoading = false,
  disabled = false,
}: NaturalInputProps) {
  const [value, setValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = useCallback(() => {
    const trimmed = value.trim();
    if (!trimmed || isLoading || disabled) return;

    onSubmit(trimmed);
    setValue('');
  }, [value, isLoading, disabled, onSubmit]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        handleSubmit();
      }
    },
    [handleSubmit]
  );

  const isDisabled = disabled || isLoading || !value.trim();

  return (
    <div class="souple-inspector" style={containerStyle}>
      <style>
        {`
          @keyframes souple-spin {
            to { transform: rotate(360deg); }
          }
        `}
      </style>
      <div style={inputContainerStyle}>
        <input
          ref={inputRef}
          type="text"
          value={value}
          onInput={(e) => setValue((e.target as HTMLInputElement).value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled || isLoading}
          style={inputStyle}
        />
        <button
          type="button"
          onClick={handleSubmit}
          disabled={isDisabled}
          style={isDisabled ? disabledButtonStyle : buttonStyle}
        >
          {isLoading ? <span style={loadingStyle} /> : 'Apply'}
        </button>
      </div>
    </div>
  );
}

/**
 * Suggestions component for common actions.
 */
export interface SuggestionsProps {
  suggestions: string[];
  onSelect: (suggestion: string) => void;
}

const suggestionsContainerStyle: Record<string, string | number> = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '8px',
  marginTop: '8px',
  justifyContent: 'center',
};

const suggestionStyle: Record<string, string | number> = {
  backgroundColor: '#16213e',
  color: '#8b8b9a',
  border: '1px solid #0f3460',
  borderRadius: '16px',
  padding: '6px 12px',
  fontSize: '12px',
  cursor: 'pointer',
  transition: 'all 0.2s',
};

export function Suggestions({ suggestions, onSelect }: SuggestionsProps) {
  return (
    <div style={suggestionsContainerStyle}>
      {suggestions.map((suggestion) => (
        <button
          key={suggestion}
          type="button"
          style={suggestionStyle}
          onClick={() => onSelect(suggestion)}
        >
          {suggestion}
        </button>
      ))}
    </div>
  );
}
