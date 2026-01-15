/**
 * Property panel for displaying element information.
 */

import type { ComponentInfo, ComputedStyleDiff, RobustSelector } from '@souple/shared';

export interface PropertyPanelProps {
  selector: RobustSelector | null;
  styles: ComputedStyleDiff | null;
  component: ComponentInfo | null;
  onClose?: () => void;
}

const panelStyle: Record<string, string | number> = {
  position: 'fixed',
  top: '16px',
  right: '16px',
  width: '320px',
  maxHeight: '80vh',
  backgroundColor: '#1a1a2e',
  color: '#e0e0e0',
  borderRadius: '8px',
  boxShadow: '0 4px 20px rgba(0, 0, 0, 0.3)',
  fontFamily: 'system-ui, -apple-system, sans-serif',
  fontSize: '13px',
  overflow: 'hidden',
  zIndex: 999999,
};

const headerStyle: Record<string, string | number> = {
  padding: '12px 16px',
  backgroundColor: '#16213e',
  borderBottom: '1px solid #0f3460',
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
};

const sectionStyle: Record<string, string | number> = {
  padding: '12px 16px',
  borderBottom: '1px solid #0f3460',
};

const labelStyle: Record<string, string | number> = {
  color: '#8b8b9a',
  fontSize: '11px',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
  marginBottom: '6px',
};

const valueStyle: Record<string, string | number> = {
  fontFamily: 'monospace',
  fontSize: '12px',
  wordBreak: 'break-word',
};

const badgeStyle: Record<string, string | number> = {
  display: 'inline-block',
  padding: '2px 6px',
  backgroundColor: '#0f3460',
  borderRadius: '4px',
  fontSize: '11px',
  marginRight: '4px',
  marginBottom: '4px',
};

const closeButtonStyle: Record<string, string | number> = {
  background: 'none',
  border: 'none',
  color: '#8b8b9a',
  cursor: 'pointer',
  fontSize: '18px',
  padding: '4px',
};

/**
 * Displays element properties and selector information.
 */
export function PropertyPanel({ selector, styles, component, onClose }: PropertyPanelProps) {
  if (!selector) {
    return null;
  }

  return (
    <div class="souple-inspector" style={panelStyle}>
      <div style={headerStyle}>
        <span style={{ fontWeight: 600 }}>Element Inspector</span>
        {onClose && (
          <button style={closeButtonStyle} onClick={onClose} type="button">
            ×
          </button>
        )}
      </div>

      <div style={{ maxHeight: 'calc(80vh - 50px)', overflowY: 'auto' }}>
        <div style={sectionStyle}>
          <div style={labelStyle}>Selector</div>
          <div style={valueStyle}>{selector.description}</div>
          <div style={{ marginTop: '8px' }}>
            <span style={badgeStyle}>{selector.primary.strategy}</span>
            <span style={{ ...badgeStyle, backgroundColor: '#1e5128' }}>
              {Math.round(selector.confidence * 100)}% confidence
            </span>
          </div>
        </div>

        {component && (
          <div style={sectionStyle}>
            <div style={labelStyle}>Component</div>
            <div style={valueStyle}>&lt;{component.name}&gt;</div>
            {component.ownerChain.length > 0 && (
              <div style={{ marginTop: '6px', color: '#8b8b9a', fontSize: '11px' }}>
                Parent: {component.ownerChain.slice(0, 3).join(' → ')}
              </div>
            )}
          </div>
        )}

        {styles?.tailwindClasses && styles.tailwindClasses.length > 0 && (
          <div style={sectionStyle}>
            <div style={labelStyle}>Tailwind Classes</div>
            <div>
              {styles.tailwindClasses.map((cls) => (
                <span key={cls} style={badgeStyle}>
                  {cls}
                </span>
              ))}
            </div>
          </div>
        )}

        {selector.fallbacks.length > 0 && (
          <div style={sectionStyle}>
            <div style={labelStyle}>Fallback Selectors</div>
            {selector.fallbacks.map((fallback, index) => (
              <div key={index} style={{ ...valueStyle, marginBottom: '4px' }}>
                <span style={{ color: '#8b8b9a' }}>{fallback.strategy}:</span> {fallback.value}
              </div>
            ))}
          </div>
        )}

        <div style={sectionStyle}>
          <div style={labelStyle}>CSS Path</div>
          <div style={{ ...valueStyle, color: '#8b8b9a', fontSize: '11px' }}>
            {selector.cssSelector}
          </div>
        </div>
      </div>
    </div>
  );
}
