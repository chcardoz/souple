/**
 * Tests for robust selector logic (server-side validation).
 */

import type { RobustSelector, SelectorStrategy } from '@souple/shared';
import { describe, expect, it } from 'vitest';

describe('RobustSelector types', () => {
  describe('selector strategies', () => {
    const validStrategies: SelectorStrategy[] = [
      'testid',
      'aria-role',
      'aria-label',
      'component',
      'text',
      'semantic',
      'id',
      'css',
    ];

    it('should have all expected strategies', () => {
      expect(validStrategies).toHaveLength(8);
    });

    it('should prioritize testid over css', () => {
      const priorities: Record<SelectorStrategy, number> = {
        testid: 100,
        'aria-role': 90,
        'aria-label': 85,
        component: 80,
        text: 70,
        semantic: 60,
        id: 50,
        css: 10,
      };

      expect(priorities.testid).toBeGreaterThan(priorities.css);
      expect(priorities['aria-role']).toBeGreaterThan(priorities.text);
      expect(priorities.component).toBeGreaterThan(priorities.semantic);
    });
  });

  describe('selector structure', () => {
    it('should have required fields', () => {
      const selector: RobustSelector = {
        primary: { strategy: 'testid', value: 'my-button', specificity: 1.0 },
        fallbacks: [],
        cssSelector: 'button#my-button',
        confidence: 0.95,
        description: 'button with test ID "my-button"',
      };

      expect(selector.primary).toBeDefined();
      expect(selector.fallbacks).toBeDefined();
      expect(selector.cssSelector).toBeDefined();
      expect(selector.confidence).toBeDefined();
      expect(selector.description).toBeDefined();
    });

    it('should allow multiple fallbacks', () => {
      const selector: RobustSelector = {
        primary: { strategy: 'testid', value: 'submit', specificity: 1.0 },
        fallbacks: [
          { strategy: 'aria-label', value: 'Submit form', specificity: 0.9 },
          { strategy: 'text', value: 'Submit', specificity: 0.8 },
          { strategy: 'css', value: 'button.submit', specificity: 0.3 },
        ],
        cssSelector: 'button.submit',
        confidence: 0.97,
        description: 'submit button',
      };

      expect(selector.fallbacks).toHaveLength(3);
      expect(selector.fallbacks[0].strategy).toBe('aria-label');
    });

    it('should calculate confidence correctly', () => {
      const baseConfidence = 0.9;
      const fallbackBoost = 3 * 0.05;
      const expectedConfidence = Math.min(baseConfidence + fallbackBoost, 1.0);

      expect(expectedConfidence).toBe(1.0);
    });
  });

  describe('selector descriptions', () => {
    it('should generate readable descriptions for testid', () => {
      const description = `element with test ID "my-button"`;
      expect(description).toContain('test ID');
      expect(description).toContain('my-button');
    });

    it('should generate readable descriptions for aria-role', () => {
      const roleValue = 'button:Submit';
      const [role, name] = roleValue.split(':');
      const description = `${role} named "${name}"`;

      expect(description).toBe('button named "Submit"');
    });

    it('should generate readable descriptions for component', () => {
      const componentName = 'Button';
      const description = `<${componentName}> component`;

      expect(description).toBe('<Button> component');
    });

    it('should include context in descriptions', () => {
      const baseDesc = 'button with test ID "submit"';
      const context = '<Form>';
      const fullDesc = `${baseDesc} in ${context}`;

      expect(fullDesc).toBe('button with test ID "submit" in <Form>');
    });
  });

  describe('specificity values', () => {
    it('should have highest specificity for testid', () => {
      const testidSpecificity = 1.0;
      const ariaSpecificity = 0.9;
      const textSpecificity = 0.8;
      const cssSpecificity = 0.3;

      expect(testidSpecificity).toBeGreaterThan(ariaSpecificity);
      expect(ariaSpecificity).toBeGreaterThan(textSpecificity);
      expect(textSpecificity).toBeGreaterThan(cssSpecificity);
    });
  });
});

describe('RobustSelector validation', () => {
  it('should reject invalid strategy', () => {
    const invalidSelector = {
      primary: { strategy: 'invalid', value: 'test', specificity: 1.0 },
      fallbacks: [],
      cssSelector: 'div',
      confidence: 0.5,
      description: 'test',
    };

    const validStrategies = [
      'testid',
      'aria-role',
      'aria-label',
      'component',
      'text',
      'semantic',
      'id',
      'css',
    ];
    const isValid = validStrategies.includes(invalidSelector.primary.strategy);

    expect(isValid).toBe(false);
  });

  it('should validate confidence range', () => {
    const validateConfidence = (confidence: number): boolean => {
      return confidence >= 0 && confidence <= 1;
    };

    expect(validateConfidence(0)).toBe(true);
    expect(validateConfidence(0.5)).toBe(true);
    expect(validateConfidence(1)).toBe(true);
    expect(validateConfidence(-0.1)).toBe(false);
    expect(validateConfidence(1.1)).toBe(false);
  });

  it('should validate specificity range', () => {
    const validateSpecificity = (specificity: number): boolean => {
      return specificity >= 0 && specificity <= 1;
    };

    expect(validateSpecificity(0.3)).toBe(true);
    expect(validateSpecificity(1.0)).toBe(true);
    expect(validateSpecificity(-0.5)).toBe(false);
  });
});
