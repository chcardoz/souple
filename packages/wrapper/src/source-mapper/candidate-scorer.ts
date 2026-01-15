/**
 * Multi-signal candidate scoring for source mapping.
 */

import type { CaptureContext, ScoreBreakdown, SourceCandidate } from '@souple/shared';

export interface ScorerWeights {
  selectorMatch: number;
  classIntersection: number;
  componentMatch: number;
  pathHeuristic: number;
  textMatch: number;
}

const DEFAULT_WEIGHTS: ScorerWeights = {
  selectorMatch: 0.35,
  classIntersection: 0.2,
  componentMatch: 0.25,
  pathHeuristic: 0.1,
  textMatch: 0.1,
};

export class CandidateScorer {
  private weights: ScorerWeights;

  constructor(weights: Partial<ScorerWeights> = {}) {
    const merged = { ...DEFAULT_WEIGHTS, ...weights };
    // Normalize weights to sum to 1
    const sum = Object.values(merged).reduce((a, b) => a + b, 0);
    if (sum > 0) {
      this.weights = {
        selectorMatch: merged.selectorMatch / sum,
        classIntersection: merged.classIntersection / sum,
        componentMatch: merged.componentMatch / sum,
        pathHeuristic: merged.pathHeuristic / sum,
        textMatch: merged.textMatch / sum,
      };
    } else {
      this.weights = merged;
    }
  }

  /**
   * Score and rank candidates based on capture context signals.
   */
  score(candidates: SourceCandidate[], context: CaptureContext): SourceCandidate[] {
    const scored = candidates.map((candidate) => {
      if (candidate.source === 'fiber') {
        return {
          ...candidate,
          score: 1.0,
          scoreBreakdown: candidate.scoreBreakdown ?? this.breakdown(candidate, context),
        };
      }

      return {
        ...candidate,
        score: this.calculateScore(candidate, context),
        scoreBreakdown: this.breakdown(candidate, context),
      };
    });

    return scored.sort((a, b) => b.score - a.score);
  }

  /**
   * Calculate weighted score for a candidate.
   */
  private calculateScore(candidate: SourceCandidate, context: CaptureContext): number {
    const breakdown = this.breakdown(candidate, context);

    return Object.entries(this.weights).reduce((sum, [key, weight]) => {
      return sum + (breakdown[key as keyof ScoreBreakdown] ?? 0) * weight;
    }, 0);
  }

  /**
   * Generate detailed score breakdown.
   */
  private breakdown(candidate: SourceCandidate, context: CaptureContext): ScoreBreakdown {
    return {
      selectorMatch: this.scoreSelectorMatch(candidate, context),
      classIntersection: this.scoreClassIntersection(candidate, context),
      componentMatch: this.scoreComponentMatch(candidate, context),
      pathHeuristic: this.scorePathHeuristic(candidate, context),
      textMatch: this.scoreTextMatch(candidate, context),
    };
  }

  /**
   * Score how well the candidate matches the selector.
   */
  private scoreSelectorMatch(candidate: SourceCandidate, context: CaptureContext): number {
    const selector = context.selector;

    if (
      selector.primary.strategy === 'testid' &&
      candidate.matchedName === selector.primary.value
    ) {
      return 1.0;
    }

    if (
      selector.primary.strategy === 'aria-label' &&
      candidate.matchedName?.toLowerCase() === selector.primary.value.toLowerCase()
    ) {
      return 0.95;
    }

    if (
      selector.primary.strategy === 'component' &&
      candidate.matchedName?.toLowerCase() === selector.primary.value.toLowerCase()
    ) {
      return 0.9;
    }

    if (selector.primary.strategy === 'text') {
      const candidateText = candidate.snippet.toLowerCase();
      const selectorText = selector.primary.value.toLowerCase();
      if (candidateText.includes(selectorText)) {
        return 0.7;
      }
    }

    return 0;
  }

  /**
   * Score Tailwind class intersection.
   */
  private scoreClassIntersection(candidate: SourceCandidate, context: CaptureContext): number {
    const tailwindClasses = context.styles.tailwindClasses ?? [];
    if (tailwindClasses.length === 0) return 0;

    const snippetClasses = this.extractClassesFromSnippet(candidate.snippet);
    if (snippetClasses.length === 0) return 0;

    const intersection = tailwindClasses.filter((c) => snippetClasses.includes(c));
    const union = new Set([...tailwindClasses, ...snippetClasses]);

    return intersection.length / union.size;
  }

  /**
   * Score component name match.
   */
  private scoreComponentMatch(candidate: SourceCandidate, context: CaptureContext): number {
    if (!context.component) return 0;

    const componentName = context.component.name.toLowerCase();

    // Check matchedName first (most precise match)
    if (candidate.matchedName?.toLowerCase() === componentName) {
      return 1.0;
    }

    // Check owner chain matches
    const ownerChainLower = context.component.ownerChain.map((o) => o.toLowerCase());
    if (candidate.matchedName && ownerChainLower.includes(candidate.matchedName.toLowerCase())) {
      return 0.7;
    }

    // Fall back to path matching (less precise) - only if matchedName is not set
    // Path matching should not apply when matchedName is explicitly set but doesn't match
    if (candidate.matchedName) {
      return 0;
    }

    const fileName = candidate.relativePath.split('/').pop()?.toLowerCase() ?? '';
    if (
      fileName.includes(componentName) &&
      !ownerChainLower.some((owner) => fileName.includes(owner))
    ) {
      return 0.9;
    }

    return 0;
  }

  /**
   * Score based on file path heuristics.
   */
  private scorePathHeuristic(candidate: SourceCandidate, context: CaptureContext): number {
    const path = candidate.relativePath.toLowerCase();
    let score = 0;

    if (path.includes('/components/') || path.includes('/ui/')) {
      score += 0.3;
    }

    if (path.startsWith('src/')) {
      score += 0.2;
    }

    if (path.includes('.test.') || path.includes('.spec.') || path.includes('__tests__')) {
      score -= 0.5;
    }

    if (path.includes('node_modules')) {
      score -= 1.0;
    }

    if (context.component?.name) {
      const fileName = path.split('/').pop() ?? '';
      if (fileName.toLowerCase().includes(context.component.name.toLowerCase())) {
        score += 0.4;
      }
    }

    return Math.max(0, Math.min(1, score));
  }

  /**
   * Score text content match.
   */
  private scoreTextMatch(candidate: SourceCandidate, context: CaptureContext): number {
    const elementText = context.element.textContent?.toLowerCase();
    if (!elementText || elementText.length < 3) return 0;

    const snippetLower = candidate.snippet.toLowerCase();

    if (snippetLower.includes(elementText)) {
      return 0.8;
    }

    const words = elementText.split(/\s+/).filter((w) => w.length >= 3);
    const matchedWords = words.filter((w) => snippetLower.includes(w));

    if (words.length > 0) {
      return (matchedWords.length / words.length) * 0.5;
    }

    return 0;
  }

  /**
   * Extract CSS classes from a code snippet.
   */
  private extractClassesFromSnippet(snippet: string): string[] {
    const classMatch = snippet.match(/class(?:Name)?=["']([^"']+)["']/);
    if (!classMatch) return [];

    return classMatch[1].split(/\s+/).filter(Boolean);
  }
}
