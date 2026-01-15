/**
 * AST-based indexer using ts-morph for component and element discovery.
 */

import type { ASTIndexEntry, ElementEntry, SourceCandidate } from '@souple/shared';
import { Project, type SourceFile, SyntaxKind } from 'ts-morph';

export class ASTIndex {
  private project: Project;
  private index = new Map<string, ASTIndexEntry>();
  private ready = false;
  private readonly sourceGlobs: string[];

  constructor(private projectRoot: string) {
    this.project = new Project({
      skipAddingFilesFromTsConfig: true,
      skipFileDependencyResolution: true,
    });
    this.sourceGlobs = [
      `${this.projectRoot}/src/**/*.{ts,tsx,js,jsx}`,
      `!${this.projectRoot}/**/node_modules/**`,
      `!${this.projectRoot}/**/*.test.*`,
      `!${this.projectRoot}/**/*.spec.*`,
    ];
  }

  /**
   * Initialize the AST index by parsing all source files.
   */
  async initialize(): Promise<void> {
    const start = performance.now();

    this.project.addSourceFilesAtPaths(this.sourceGlobs);

    const sourceFiles = this.project.getSourceFiles();
    await Promise.all(sourceFiles.map((file) => this.indexFile(file.getFilePath())));

    this.ready = true;
    const elapsed = performance.now() - start;
    console.log(`AST index ready: ${sourceFiles.length} files in ${elapsed.toFixed(0)}ms`);
  }

  /**
   * Refresh the index with any new files on disk.
   */
  async refresh(): Promise<void> {
    if (!this.ready) return;

    this.project.addSourceFilesAtPaths(this.sourceGlobs);
    const sourceFiles = this.project.getSourceFiles();
    const pending: Promise<void>[] = [];

    for (const file of sourceFiles) {
      const filePath = file.getFilePath();
      if (!this.index.has(filePath)) {
        pending.push(this.indexFile(filePath));
      }
    }

    await Promise.all(pending);
  }

  /**
   * Check if the index is ready for queries.
   */
  isReady(): boolean {
    return this.ready;
  }

  /**
   * Index a single file.
   */
  private async indexFile(filePath: string): Promise<void> {
    const sourceFile = this.project.getSourceFile(filePath);
    if (!sourceFile) return;

    const entry: ASTIndexEntry = {
      file: filePath,
      components: [],
      elements: [],
      classes: new Set(),
      testIds: new Set(),
    };

    this.indexComponents(sourceFile, entry);
    this.indexJsxElements(sourceFile, entry);

    this.index.set(filePath, entry);
  }

  /**
   * Index React components in a source file.
   */
  private indexComponents(sourceFile: SourceFile, entry: ASTIndexEntry): void {
    const functionDecls = sourceFile.getFunctions();
    const variableDecls = sourceFile.getVariableDeclarations();

    this.indexFunctionComponents(sourceFile, functionDecls, entry);
    this.indexVariableComponents(sourceFile, variableDecls, entry);
    // Also index nested function components
    this.indexNestedComponents(sourceFile, entry);
  }

  /**
   * Index components from function declarations.
   */
  private indexFunctionComponents(
    sourceFile: SourceFile,
    functionDecls: unknown[],
    entry: ASTIndexEntry
  ): void {
    for (const fn of functionDecls) {
      const fnNode = fn as { getName: () => string | undefined };
      const name = fnNode.getName();
      if (!name || !this.isPascalCase(name)) continue;

      if (this.hasJsxReturn(fn)) {
        entry.components.push(
          this.createComponentEntry(
            sourceFile,
            fn,
            name,
            this.extractProps(fn),
            this.extractJsxElementNames(fn)
          )
        );
      }
    }
  }

  /**
   * Index components from variable declarations.
   */
  private indexVariableComponents(
    sourceFile: SourceFile,
    variableDecls: unknown[],
    entry: ASTIndexEntry
  ): void {
    for (const varDecl of variableDecls) {
      const varNode = varDecl as {
        getName: () => string | undefined;
        getInitializer: () => unknown;
      };
      const name = varNode.getName();
      if (!name || !this.isPascalCase(name)) continue;

      const initializer = varNode.getInitializer();
      if (!initializer) continue;

      // Check for React.forwardRef() calls
      if (this.isForwardRefCall(initializer)) {
        const forwardRefFn = this.getForwardRefFunction(initializer);
        if (forwardRefFn && this.hasJsxReturn(forwardRefFn)) {
          entry.components.push(
            this.createComponentEntry(
              sourceFile,
              varDecl,
              name,
              [],
              this.extractJsxElementNames(forwardRefFn)
            )
          );
        }
        continue;
      }

      if (this.isFunctionInitializer(initializer) && this.hasJsxReturn(initializer)) {
        entry.components.push(
          this.createComponentEntry(
            sourceFile,
            varDecl,
            name,
            [],
            this.extractJsxElementNames(initializer)
          )
        );
      }
    }
  }

  /**
   * Check if an initializer is a function expression.
   */
  private isFunctionInitializer(initializer: unknown): boolean {
    const initNode = initializer as { getKind: () => number };
    const kind = initNode.getKind();
    return kind === SyntaxKind.ArrowFunction || kind === SyntaxKind.FunctionExpression;
  }

  /**
   * Check if an initializer is a React.forwardRef() call.
   */
  private isForwardRefCall(initializer: unknown): boolean {
    const initNode = initializer as {
      getKind: () => number;
      getExpression?: () => unknown;
    };
    if (initNode.getKind?.() !== SyntaxKind.CallExpression) return false;

    const callExpr = initNode as {
      getExpression: () => unknown;
    };
    const expr = callExpr.getExpression();
    const exprNode = expr as {
      getKind?: () => number;
      getExpression?: () => unknown;
      getName?: () => string;
    };

    // Check for React.forwardRef or forwardRef
    if (exprNode.getKind?.() === SyntaxKind.PropertyAccessExpression) {
      const propAccess = exprNode as {
        getName: () => string;
        getExpression: () => unknown;
      };
      const obj = propAccess.getExpression() as { getText?: () => string };
      const prop = propAccess.getName();
      return (obj.getText?.() === 'React' || obj.getText?.() === 'react') && prop === 'forwardRef';
    }

    // Check for direct forwardRef call (if imported)
    if (exprNode.getKind?.() === SyntaxKind.Identifier) {
      return exprNode.getName?.() === 'forwardRef';
    }

    return false;
  }

  /**
   * Extract the function from a React.forwardRef() call.
   */
  private getForwardRefFunction(initializer: unknown): unknown | null {
    const callExpr = initializer as {
      getArguments: () => unknown[];
    };
    const args = callExpr.getArguments();
    if (args.length === 0) return null;

    const firstArg = args[0];
    const argNode = firstArg as { getKind: () => number };
    const kind = argNode.getKind();
    if (kind === SyntaxKind.ArrowFunction || kind === SyntaxKind.FunctionExpression) {
      return firstArg;
    }

    return null;
  }

  /**
   * Index nested function components (functions defined inside other functions).
   */
  private indexNestedComponents(sourceFile: SourceFile, entry: ASTIndexEntry): void {
    // Get all function declarations, including nested ones
    const allFunctions = sourceFile.getDescendantsOfKind(SyntaxKind.FunctionDeclaration);

    for (const fn of allFunctions) {
      const fnNode = fn as {
        getName: () => string | undefined;
        getStartLineNumber: () => number;
      };
      const name = fnNode.getName();
      if (!name || !this.isPascalCase(name)) continue;

      // Check if it returns JSX
      if (this.hasJsxReturn(fn)) {
        entry.components.push(
          this.createComponentEntry(
            sourceFile,
            fn,
            name,
            this.extractProps(fn),
            this.extractJsxElementNames(fn)
          )
        );
      }
    }
  }

  /**
   * Create a component entry from a node.
   */
  private createComponentEntry(
    sourceFile: SourceFile,
    node: unknown,
    name: string,
    props: string[],
    jsxElements: string[]
  ): { name: string; line: number; column: number; props: string[]; jsxElements: string[] } {
    const nodeObj = node as {
      getStart: () => number;
      getStartLineNumber: () => number;
    };
    const startPos = nodeObj.getStart();
    const lineStarts = sourceFile.compilerNode.getLineStarts();
    const line = nodeObj.getStartLineNumber();
    return {
      name,
      line,
      column: startPos - lineStarts[line - 1] + 1,
      props,
      jsxElements,
    };
  }

  /**
   * Index JSX elements in a source file.
   */
  private indexJsxElements(sourceFile: SourceFile, entry: ASTIndexEntry): void {
    const jsxElements = sourceFile.getDescendantsOfKind(SyntaxKind.JsxElement);
    const jsxSelfClosing = sourceFile.getDescendantsOfKind(SyntaxKind.JsxSelfClosingElement);

    for (const jsx of [...jsxElements, ...jsxSelfClosing]) {
      const elementEntry = this.extractElementInfo(jsx, sourceFile);
      if (elementEntry) {
        entry.elements.push(elementEntry);
        for (const cls of elementEntry.classes) {
          entry.classes.add(cls);
        }
        if (elementEntry.testId) {
          entry.testIds.add(elementEntry.testId);
        }
      }
    }
  }

  /**
   * Extract element information from a JSX node.
   */
  private extractElementInfo(jsx: unknown, sourceFile: SourceFile): ElementEntry | null {
    const jsxNode = jsx as {
      getOpeningElement?: () => unknown;
      getTagNameNode?: () => { getText: () => string };
      getStartLineNumber: () => number;
      getStart: () => number;
      getAttributes?: () => unknown[];
    };

    const openingElement = jsxNode.getOpeningElement?.() ?? jsxNode;
    const openingNode = openingElement as {
      getTagNameNode: () => { getText: () => string };
      getAttributes: () => unknown[];
    };

    const tagName = openingNode.getTagNameNode().getText();
    const startPos = jsxNode.getStart();
    const lineStarts = sourceFile.compilerNode.getLineStarts();
    const line = jsxNode.getStartLineNumber();
    const column = startPos - lineStarts[line - 1] + 1;

    const attributes = openingNode.getAttributes();
    const attrInfo = this.extractAttributes(attributes, sourceFile);

    return {
      tagName: tagName.toLowerCase(),
      line: attrInfo.testIdLine ?? line,
      column,
      classes: attrInfo.classes,
      testId: attrInfo.testId,
      ariaLabel: attrInfo.ariaLabel,
      textContent: undefined,
    };
  }

  /**
   * Extract attribute information from JSX attributes.
   */
  private extractAttributes(
    attributes: unknown[],
    sourceFile: SourceFile
  ): {
    classes: string[];
    testId: string | undefined;
    testIdLine: number | undefined;
    ariaLabel: string | undefined;
  } {
    const result = {
      classes: [] as string[],
      testId: undefined as string | undefined,
      testIdLine: undefined as number | undefined,
      ariaLabel: undefined as string | undefined,
    };

    for (const attr of attributes) {
      const attrNode = attr as {
        getKind?: () => number;
        getNameNode?: () => { getText: () => string };
        getInitializer?: () => unknown;
        getStart: () => number;
        getStartLineNumber?: () => number;
      };
      if (attrNode.getKind?.() !== SyntaxKind.JsxAttribute) continue;

      const name = attrNode.getNameNode?.()?.getText();
      const value = this.getAttributeValue(attrNode);

      if (name === 'className' && value) {
        result.classes = value.split(/\s+/).filter(Boolean);
      } else if (this.isTestIdAttribute(name)) {
        result.testId = value;
        result.testIdLine = this.getAttributeLineNumber(attrNode, sourceFile);
      } else if (name === 'aria-label') {
        result.ariaLabel = value;
      }
    }

    return result;
  }

  /**
   * Check if an attribute name is a test ID attribute.
   */
  private isTestIdAttribute(name: string | undefined): boolean {
    return name !== undefined && ['data-testid', 'data-test-id', 'data-cy'].includes(name);
  }

  /**
   * Get the line number of an attribute.
   */
  private getAttributeLineNumber(
    attrNode: { getStart: () => number; getStartLineNumber?: () => number },
    sourceFile: SourceFile
  ): number {
    if (attrNode.getStartLineNumber) {
      return attrNode.getStartLineNumber();
    }

    // Fallback: calculate line from position
    const attrStart = attrNode.getStart();
    const attrLineStarts = sourceFile.compilerNode.getLineStarts();
    for (let i = attrLineStarts.length - 1; i >= 0; i--) {
      if (attrStart >= attrLineStarts[i]) {
        return i + 1;
      }
    }
    return 1;
  }

  /**
   * Get the string value of a JSX attribute.
   */
  private getAttributeValue(attr: unknown): string | undefined {
    const attrNode = attr as { getInitializer?: () => unknown };
    const initializer = attrNode.getInitializer?.();
    if (!initializer) return undefined;

    const initNode = initializer as {
      getKind?: () => number;
      getLiteralText?: () => string;
      getExpression?: () => unknown;
    };

    if (initNode.getKind?.() === SyntaxKind.StringLiteral) {
      return initNode.getLiteralText?.();
    }

    if (initNode.getKind?.() === SyntaxKind.JsxExpression) {
      const expr = initNode.getExpression?.() as
        | { getKind?: () => number; getLiteralText?: () => string }
        | undefined;
      if (expr?.getKind?.() === SyntaxKind.StringLiteral) {
        return expr.getLiteralText?.();
      }
    }

    return undefined;
  }

  /**
   * Check if a function has JSX in its return statements.
   */
  private hasJsxReturn(node: unknown): boolean {
    const fnNode = node as { getDescendantsOfKind: (kind: number) => unknown[] };
    const returnStmts = fnNode.getDescendantsOfKind(SyntaxKind.ReturnStatement);

    return returnStmts.some((r) => {
      const returnNode = r as { getDescendantsOfKind: (kind: number) => unknown[] };
      return (
        returnNode.getDescendantsOfKind(SyntaxKind.JsxElement).length > 0 ||
        returnNode.getDescendantsOfKind(SyntaxKind.JsxSelfClosingElement).length > 0
      );
    });
  }

  /**
   * Extract JSX element names from a function.
   */
  private extractJsxElementNames(node: unknown): string[] {
    const fnNode = node as { getDescendantsOfKind: (kind: number) => unknown[] };
    const elements = new Set<string>();

    const jsxElements = fnNode.getDescendantsOfKind(SyntaxKind.JsxElement);
    const jsxSelfClosing = fnNode.getDescendantsOfKind(SyntaxKind.JsxSelfClosingElement);

    for (const jsx of [...jsxElements, ...jsxSelfClosing]) {
      const jsxNode = jsx as {
        getOpeningElement?: () => unknown;
        getTagNameNode?: () => { getText: () => string };
      };
      const opening = jsxNode.getOpeningElement?.() ?? jsxNode;
      const openingNode = opening as { getTagNameNode: () => { getText: () => string } };
      elements.add(openingNode.getTagNameNode().getText().toLowerCase());
    }

    return [...elements];
  }

  /**
   * Extract prop names from a function's parameters.
   */
  private extractProps(fn: unknown): string[] {
    const fnNode = fn as { getParameters?: () => unknown[] };
    const params = fnNode.getParameters?.() ?? [];
    if (params.length === 0) return [];

    const firstParam = params[0] as { getTypeNode?: () => unknown };
    const typeNode = firstParam.getTypeNode?.();
    if (!typeNode) return [];

    const typeNodeObj = typeNode as { getProperties?: () => unknown[] };
    const properties = typeNodeObj.getProperties?.() ?? [];

    return properties.map((prop) => {
      const propNode = prop as { getName: () => string };
      return propNode.getName();
    });
  }

  private isPascalCase(name: string): boolean {
    return /^[A-Z][a-zA-Z0-9]*$/.test(name);
  }

  /**
   * Find elements by test ID.
   */
  findByTestId(testId: string): SourceCandidate[] {
    const results: SourceCandidate[] = [];

    for (const [file, entry] of this.index) {
      if (!entry.testIds.has(testId)) continue;

      for (const element of entry.elements) {
        if (element.testId === testId) {
          results.push({
            file,
            relativePath: this.relativize(file),
            line: element.line,
            column: element.column,
            matchedName: testId,
            snippet: this.getSnippet(file, element.line),
            score: 1.0,
            source: 'ast',
            scoreBreakdown: {
              selectorMatch: 1.0,
              classIntersection: 0,
              componentMatch: 0,
              pathHeuristic: 0,
              textMatch: 0,
            },
          });
        }
      }
    }

    return results;
  }

  /**
   * Find components by name.
   */
  findByComponent(componentName: string): SourceCandidate[] {
    const results: SourceCandidate[] = [];

    for (const [file, entry] of this.index) {
      for (const component of entry.components) {
        if (component.name.toLowerCase() === componentName.toLowerCase()) {
          results.push({
            file,
            relativePath: this.relativize(file),
            line: component.line,
            column: component.column,
            matchedName: component.name,
            snippet: this.getSnippet(file, component.line),
            score: 0.95,
            source: 'ast',
            scoreBreakdown: {
              selectorMatch: 0,
              classIntersection: 0,
              componentMatch: 0.95,
              pathHeuristic: 0,
              textMatch: 0,
            },
          });
        }
      }
    }

    return results;
  }

  /**
   * Find elements by CSS classes.
   */
  findByClasses(classes: string[]): SourceCandidate[] {
    const results: SourceCandidate[] = [];
    const classSet = new Set(classes);

    for (const [file, entry] of this.index) {
      const hasOverlap = classes.some((c) => entry.classes.has(c));
      if (!hasOverlap) continue;

      for (const element of entry.elements) {
        const intersection = element.classes.filter((c) => classSet.has(c));
        if (intersection.length === 0) continue;

        const intersectionScore =
          intersection.length / Math.max(classes.length, element.classes.length);

        results.push({
          file,
          relativePath: this.relativize(file),
          line: element.line,
          column: element.column,
          matchedName: element.tagName,
          snippet: this.getSnippet(file, element.line),
          score: intersectionScore * 0.7,
          source: 'ast',
          scoreBreakdown: {
            selectorMatch: 0,
            classIntersection: intersectionScore,
            componentMatch: 0,
            pathHeuristic: 0,
            textMatch: 0,
          },
        });
      }
    }

    return results;
  }

  /**
   * Find elements by ARIA label.
   */
  findByAriaLabel(label: string): SourceCandidate[] {
    const results: SourceCandidate[] = [];
    const labelLower = label.toLowerCase();

    for (const [file, entry] of this.index) {
      for (const element of entry.elements) {
        if (element.ariaLabel?.toLowerCase().includes(labelLower)) {
          const matchScore = element.ariaLabel.toLowerCase() === labelLower ? 1.0 : 0.8;

          results.push({
            file,
            relativePath: this.relativize(file),
            line: element.line,
            column: element.column,
            matchedName: element.ariaLabel,
            snippet: this.getSnippet(file, element.line),
            score: matchScore * 0.9,
            source: 'ast',
            scoreBreakdown: {
              selectorMatch: matchScore,
              classIntersection: 0,
              componentMatch: 0,
              pathHeuristic: 0,
              textMatch: 0,
            },
          });
        }
      }
    }

    return results;
  }

  /**
   * Update the index for a single file.
   */
  updateFile(filePath: string): void {
    this.index.delete(filePath);
    const sourceFile = this.project.getSourceFile(filePath);
    if (sourceFile) {
      sourceFile.refreshFromFileSystemSync();
    } else {
      this.project.addSourceFileAtPath(filePath);
    }
    this.indexFile(filePath);
  }

  /**
   * Remove a file from the index.
   */
  removeFile(filePath: string): void {
    this.index.delete(filePath);
    const sourceFile = this.project.getSourceFile(filePath);
    if (sourceFile) {
      this.project.removeSourceFile(sourceFile);
    }
  }

  private relativize(filePath: string): string {
    return filePath.replace(`${this.projectRoot}/`, '');
  }

  private getSnippet(filePath: string, line: number): string {
    const sourceFile = this.project.getSourceFile(filePath);
    if (!sourceFile) return '';

    const lines = sourceFile.getFullText().split('\n');
    const start = Math.max(0, line - 2);
    const end = Math.min(lines.length, line + 2);

    return lines.slice(start, end).join('\n');
  }
}
