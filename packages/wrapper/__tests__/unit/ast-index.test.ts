/**
 * Tests for AST index.
 * Enhanced with edge cases that can't be cheated by hardcoding.
 */

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ASTIndex } from '../../src/source-mapper/ast-index.js';

describe('ASTIndex', () => {
  let testDir: string;
  let astIndex: ASTIndex;

  beforeAll(async () => {
    testDir = join(tmpdir(), `ast-index-test-${Date.now()}`);
    mkdirSync(join(testDir, 'src', 'components'), { recursive: true });
    mkdirSync(join(testDir, 'src', 'utils'), { recursive: true });

    // Basic components
    writeFileSync(
      join(testDir, 'src', 'components', 'Button.tsx'),
      `
import React from 'react';

export function Button({ children, onClick }) {
  return (
    <button
      data-testid="primary-button"
      className="bg-blue-500 text-white px-4 py-2 rounded"
      onClick={onClick}
      aria-label="Click me"
    >
      {children}
    </button>
  );
}
`
    );

    writeFileSync(
      join(testDir, 'src', 'components', 'Card.tsx'),
      `
import React from 'react';

export const Card = ({ title, content }) => {
  return (
    <div data-testid="card" className="p-4 border rounded shadow">
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="mt-2 text-gray-600">{content}</p>
    </div>
  );
};
`
    );

    // Dynamic testId with template literal
    writeFileSync(
      join(testDir, 'src', 'components', 'DynamicItem.tsx'),
      `
import React from 'react';

export function DynamicItem({ id, label }) {
  return (
    <div data-testid={\`item-\${id}\`} className="item">
      {label}
    </div>
  );
}
`
    );

    // Spread props with testId
    writeFileSync(
      join(testDir, 'src', 'components', 'SpreadProps.tsx'),
      `
import React from 'react';

export function SpreadProps(props) {
  return (
    <div {...props} className="spread-component">
      Content
    </div>
  );
}
`
    );

    // Conditional JSX returns
    writeFileSync(
      join(testDir, 'src', 'components', 'Conditional.tsx'),
      `
import React from 'react';

export function Conditional({ loading }) {
  if (loading) {
    return <div data-testid="skeleton" className="skeleton">Loading...</div>;
  }
  return <button data-testid="submit-btn" className="btn">Submit</button>;
}
`
    );

    // forwardRef component
    writeFileSync(
      join(testDir, 'src', 'components', 'ForwardRefButton.tsx'),
      `
import React from 'react';

export const ForwardRefButton = React.forwardRef((props, ref) => {
  return (
    <button ref={ref} data-testid="forward-ref-btn" className="btn">
      {props.children}
    </button>
  );
});
`
    );

    // Re-exported component with alias
    writeFileSync(
      join(testDir, 'src', 'components', 'Aliases.tsx'),
      `
import React from 'react';

function OriginalButton() {
  return <button data-testid="original-btn">Original</button>;
}

export { OriginalButton as PrimaryButton };
export { OriginalButton as SecondaryButton };
`
    );

    // Nested component definitions
    writeFileSync(
      join(testDir, 'src', 'components', 'Nested.tsx'),
      `
import React from 'react';

export function ParentComponent() {
  function NestedChild() {
    return <div data-testid="nested-child">Nested</div>;
  }

  return (
    <div data-testid="parent-component">
      <NestedChild />
    </div>
  );
}
`
    );

    // Multiple data-testid variants
    writeFileSync(
      join(testDir, 'src', 'components', 'TestIdVariants.tsx'),
      `
import React from 'react';

export function TestIdVariants() {
  return (
    <div>
      <button data-testid="standard-testid">Standard</button>
      <button data-test-id="hyphenated-testid">Hyphenated</button>
      <button data-cy="cypress-testid">Cypress</button>
    </div>
  );
}
`
    );

    // JSX expression values with constants
    writeFileSync(
      join(testDir, 'src', 'components', 'Constants.tsx'),
      `
import React from 'react';

const TEST_IDS = {
  BUTTON: 'constant-button',
  INPUT: 'constant-input'
};

export function ConstantTestIds() {
  return (
    <div>
      <button data-testid={TEST_IDS.BUTTON}>Button</button>
      <input data-testid={TEST_IDS.INPUT} />
    </div>
  );
}
`
    );

    // Component with no JSX (should not be indexed as component)
    writeFileSync(
      join(testDir, 'src', 'utils', 'helper.ts'),
      `
export function NotAComponent() {
  return { foo: 'bar' };
}

export const AlsoNotAComponent = () => {
  return 123;
};
`
    );

    // Component with lowercase name (should not be indexed)
    writeFileSync(
      join(testDir, 'src', 'components', 'lowercase.tsx'),
      `
import React from 'react';

export function lowercase() {
  return <div>Should not be indexed</div>;
}
`
    );

    astIndex = new ASTIndex(testDir);
    await astIndex.initialize();
  });

  afterAll(() => {
    rmSync(testDir, { recursive: true, force: true });
  });

  describe('findByTestId', () => {
    it('should find element by exact testid', () => {
      const results = astIndex.findByTestId('primary-button');

      expect(results.length).toBeGreaterThan(0);
      expect(results[0].matchedName).toBe('primary-button');
      expect(results[0].score).toBe(1.0);
      expect(results[0].source).toBe('ast');
    });

    it('should return empty array for non-existent testid', () => {
      const results = astIndex.findByTestId('non-existent-testid');

      expect(results).toEqual([]);
    });

    it('should find card testid', () => {
      const results = astIndex.findByTestId('card');

      expect(results.length).toBeGreaterThan(0);
      expect(results[0].matchedName).toBe('card');
    });
  });

  describe('findByComponent', () => {
    it('should find component by name', () => {
      const results = astIndex.findByComponent('Button');

      expect(results.length).toBeGreaterThan(0);
      expect(results[0].matchedName).toBe('Button');
      expect(results[0].relativePath).toContain('Button.tsx');
    });

    it('should find component case-insensitively', () => {
      const results = astIndex.findByComponent('button');

      expect(results.length).toBeGreaterThan(0);
      expect(results[0].matchedName).toBe('Button');
    });

    it('should find arrow function components', () => {
      const results = astIndex.findByComponent('Card');

      expect(results.length).toBeGreaterThan(0);
      expect(results[0].matchedName).toBe('Card');
    });

    it('should return empty array for non-existent component', () => {
      const results = astIndex.findByComponent('NonExistentComponent');

      expect(results).toEqual([]);
    });
  });

  describe('findByClasses', () => {
    it('should find elements with matching classes', () => {
      const results = astIndex.findByClasses(['bg-blue-500', 'text-white']);

      expect(results.length).toBeGreaterThan(0);
      expect(results[0].scoreBreakdown.classIntersection).toBeGreaterThan(0);
    });

    it('should calculate correct intersection score', () => {
      const results = astIndex.findByClasses(['p-4', 'border', 'rounded']);

      expect(results.length).toBeGreaterThan(0);
    });

    it('should return empty array for non-matching classes', () => {
      const results = astIndex.findByClasses(['non-existent-class']);

      expect(results).toEqual([]);
    });
  });

  describe('findByAriaLabel', () => {
    it('should find element by exact aria-label', () => {
      const results = astIndex.findByAriaLabel('Click me');

      expect(results.length).toBeGreaterThan(0);
      expect(results[0].matchedName).toBe('Click me');
    });

    it('should find element by partial aria-label', () => {
      const results = astIndex.findByAriaLabel('Click');

      expect(results.length).toBeGreaterThan(0);
    });

    it('should return empty array for non-matching label', () => {
      const results = astIndex.findByAriaLabel('non-existent-label');

      expect(results).toEqual([]);
    });
  });

  describe('isReady', () => {
    it('should return true after initialization', () => {
      expect(astIndex.isReady()).toBe(true);
    });
  });

  describe('Edge Cases - Dynamic testIds', () => {
    it('should not find dynamic testId with template literal', () => {
      // Template literals like `item-${id}` can't be statically analyzed
      const results = astIndex.findByTestId('item-123');

      // Should return empty because the testId is dynamic
      expect(results).toEqual([]);
    });
  });

  describe('Edge Cases - Conditional JSX', () => {
    it('should find testIds from all return paths', () => {
      const skeletonResults = astIndex.findByTestId('skeleton');
      const submitResults = astIndex.findByTestId('submit-btn');

      expect(skeletonResults.length).toBeGreaterThan(0);
      expect(submitResults.length).toBeGreaterThan(0);
      expect(skeletonResults[0].relativePath).toContain('Conditional.tsx');
      expect(submitResults[0].relativePath).toContain('Conditional.tsx');
    });
  });

  describe('Edge Cases - forwardRef components', () => {
    it('should index forwardRef components', () => {
      const results = astIndex.findByComponent('ForwardRefButton');

      expect(results.length).toBeGreaterThan(0);
      expect(results[0].matchedName).toBe('ForwardRefButton');
    });

    it('should find testIds in forwardRef components', () => {
      const results = astIndex.findByTestId('forward-ref-btn');

      expect(results.length).toBeGreaterThan(0);
      expect(results[0].relativePath).toContain('ForwardRefButton.tsx');
    });
  });

  describe('Edge Cases - Component aliases', () => {
    it('should find original component name, not alias', () => {
      const results = astIndex.findByComponent('OriginalButton');

      expect(results.length).toBeGreaterThan(0);
      expect(results[0].matchedName).toBe('OriginalButton');
    });

    it('should not find component by export alias', () => {
      // Aliases are export-level, not reflected in AST component names
      const results = astIndex.findByComponent('PrimaryButton');

      expect(results).toEqual([]);
    });
  });

  describe('Edge Cases - Nested components', () => {
    it('should find both parent and nested child components', () => {
      const parentResults = astIndex.findByComponent('ParentComponent');
      const childResults = astIndex.findByComponent('NestedChild');

      expect(parentResults.length).toBeGreaterThan(0);
      expect(childResults.length).toBeGreaterThan(0);
    });

    it('should find testIds from nested components', () => {
      const parentTestId = astIndex.findByTestId('parent-component');
      const childTestId = astIndex.findByTestId('nested-child');

      expect(parentTestId.length).toBeGreaterThan(0);
      expect(childTestId.length).toBeGreaterThan(0);
    });
  });

  describe('Edge Cases - testId variants', () => {
    it('should find data-testid', () => {
      const results = astIndex.findByTestId('standard-testid');
      expect(results.length).toBeGreaterThan(0);
    });

    it('should find data-test-id (hyphenated)', () => {
      const results = astIndex.findByTestId('hyphenated-testid');
      expect(results.length).toBeGreaterThan(0);
    });

    it('should find data-cy (Cypress)', () => {
      const results = astIndex.findByTestId('cypress-testid');
      expect(results.length).toBeGreaterThan(0);
    });
  });

  describe('Edge Cases - JSX expression values', () => {
    it('should not find testIds defined as constant references', () => {
      // Constants like TEST_IDS.BUTTON can't be statically resolved
      const results = astIndex.findByTestId('constant-button');

      expect(results).toEqual([]);
    });
  });

  describe('Edge Cases - Non-component functions', () => {
    it("should not index functions that don't return JSX", () => {
      const results = astIndex.findByComponent('NotAComponent');
      expect(results).toEqual([]);
    });

    it("should not index arrow functions that don't return JSX", () => {
      const results = astIndex.findByComponent('AlsoNotAComponent');
      expect(results).toEqual([]);
    });
  });

  describe('Edge Cases - PascalCase validation', () => {
    it('should not index components with lowercase names', () => {
      const results = astIndex.findByComponent('lowercase');
      expect(results).toEqual([]);
    });
  });

  describe('Line number accuracy', () => {
    it('should return accurate line numbers', () => {
      const results = astIndex.findByComponent('Button');
      expect(results.length).toBeGreaterThan(0);

      const result = results[0];
      const fileContent = readFileSync(result.file, 'utf-8');
      const lines = fileContent.split('\n');

      // Line numbers are 1-indexed
      const actualLine = lines[result.line - 1];

      // The line should contain the function/component definition
      expect(actualLine).toMatch(/function Button|const Button/);
    });

    it('should return accurate line numbers for testIds', () => {
      const results = astIndex.findByTestId('primary-button');
      expect(results.length).toBeGreaterThan(0);

      const result = results[0];
      const fileContent = readFileSync(result.file, 'utf-8');
      const lines = fileContent.split('\n');

      const actualLine = lines[result.line - 1];

      // The line should contain the testId attribute
      expect(actualLine).toContain('data-testid');
    });
  });

  describe('Snippet content verification', () => {
    it('should return actual code snippets', () => {
      const results = astIndex.findByTestId('primary-button');
      expect(results.length).toBeGreaterThan(0);

      const snippet = results[0].snippet;

      // Snippet should contain actual code, not empty or garbage
      expect(snippet).toBeTruthy();
      expect(snippet.length).toBeGreaterThan(0);
      expect(snippet).toContain('data-testid');
    });

    it('should include surrounding context in snippets', () => {
      const results = astIndex.findByComponent('Card');
      expect(results.length).toBeGreaterThan(0);

      const snippet = results[0].snippet;

      // Should include lines around the component definition
      expect(snippet.split('\n').length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('Class intersection', () => {
    it('should find elements with exact class matches', () => {
      const results = astIndex.findByClasses(['bg-blue-500', 'text-white', 'px-4', 'py-2']);

      expect(results.length).toBeGreaterThan(0);
      expect(results[0].scoreBreakdown.classIntersection).toBeGreaterThan(0);
    });

    it('should calculate correct intersection score', () => {
      // Card has: p-4, border, rounded, shadow
      const results = astIndex.findByClasses(['p-4', 'border', 'rounded']);

      expect(results.length).toBeGreaterThan(0);

      // Intersection: 3 (p-4, border, rounded)
      // Union: 4 (p-4, border, rounded, shadow)
      // Score should be 3/4 = 0.75
      const cardResult = results.find((r) => r.relativePath.includes('Card.tsx'));
      expect(cardResult).toBeDefined();
      expect(cardResult?.scoreBreakdown.classIntersection).toBeCloseTo(0.75, 2);
    });

    it('should return empty for completely non-matching classes', () => {
      const results = astIndex.findByClasses(['nonexistent-class-1', 'nonexistent-class-2']);

      expect(results).toEqual([]);
    });
  });

  describe('updateFile', () => {
    it('should update index when file changes', () => {
      const newFile = join(testDir, 'src', 'components', 'Updated.tsx');

      writeFileSync(
        newFile,
        `
import React from 'react';

export function UpdatedComponent() {
  return <div data-testid="before-update">Before</div>;
}
`
      );

      astIndex.updateFile(newFile);

      let results = astIndex.findByTestId('before-update');
      expect(results.length).toBeGreaterThan(0);

      // Now update the file
      writeFileSync(
        newFile,
        `
import React from 'react';

export function UpdatedComponent() {
  return <div data-testid="after-update">After</div>;
}
`
      );

      astIndex.updateFile(newFile);

      // Old testId should not be found
      results = astIndex.findByTestId('before-update');
      expect(results).toEqual([]);

      // New testId should be found
      results = astIndex.findByTestId('after-update');
      expect(results.length).toBeGreaterThan(0);
    });
  });

  describe('removeFile', () => {
    it('should remove file from index', () => {
      const tempFile = join(testDir, 'src', 'components', 'Temporary.tsx');

      writeFileSync(
        tempFile,
        `
import React from 'react';

export function TemporaryComponent() {
  return <div data-testid="temp-component">Temp</div>;
}
`
      );

      astIndex.updateFile(tempFile);

      let results = astIndex.findByTestId('temp-component');
      expect(results.length).toBeGreaterThan(0);

      // Remove the file
      astIndex.removeFile(tempFile);

      results = astIndex.findByTestId('temp-component');
      expect(results).toEqual([]);
    });
  });
});
