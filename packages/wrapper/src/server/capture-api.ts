/**
 * Capture API endpoint for receiving element captures.
 */

import type { CaptureContext } from '@souple/shared';
import { type Request, type Response, Router } from 'express';
import type { AgentAdapter } from '../agents/adapter.js';
import { PromptBuilder } from '../prompt/builder.js';
import type { SourceMapper } from '../source-mapper/index.js';
import { logger } from '../ui/logger.js';

export interface CaptureApiOptions {
  sourceMapper: SourceMapper;
  agentAdapter: AgentAdapter;
}

/**
 * Create the capture API router.
 */
export function createCaptureRouter(options: CaptureApiOptions): Router {
  const { sourceMapper, agentAdapter } = options;
  const router = Router();
  const promptBuilder = new PromptBuilder();

  router.post('/capture', async (req: Request, res: Response) => {
    const startTime = performance.now();

    try {
      const context: CaptureContext = req.body;

      logger.event('Capture Received', {
        selector: context.selector.description,
        confidence: `${(context.selector.confidence * 100).toFixed(0)}%`,
        component: context.component?.name ?? 'none',
        instruction: context.instruction.slice(0, 50),
      });

      const findStart = performance.now();
      const candidates = await sourceMapper.findCandidates(context);
      const findElapsed = performance.now() - findStart;

      logger.info(`Found ${candidates.length} candidates in ${findElapsed.toFixed(0)}ms`);

      if (candidates.length === 0) {
        logger.warning('No source candidates found');
        return res.status(404).json({
          error: 'Could not locate source file',
          selector: context.selector,
        });
      }

      const topCandidate = candidates[0];
      const topCandidatePath =
        topCandidate.relativePath && topCandidate.file.endsWith(topCandidate.relativePath)
          ? topCandidate.relativePath
          : topCandidate.file;
      logger.event('Top Candidate', {
        file: topCandidate.relativePath,
        line: topCandidate.line,
        score: `${(topCandidate.score * 100).toFixed(0)}%`,
        source: topCandidate.source,
      });

      const contextWithCandidates: CaptureContext = {
        ...context,
        candidates,
      };
      const structuredPrompt = promptBuilder.build(contextWithCandidates);
      const naturalPrompt = promptBuilder.toNaturalLanguage(structuredPrompt);

      const agentStart = performance.now();
      await agentAdapter.execute(naturalPrompt, contextWithCandidates);
      const agentElapsed = performance.now() - agentStart;

      const totalElapsed = performance.now() - startTime;

      logger.success(
        `Changes applied in ${totalElapsed.toFixed(0)}ms (agent: ${agentElapsed.toFixed(0)}ms)`
      );

      res.json({
        success: true,
        topCandidate: {
          file: topCandidatePath,
          line: topCandidate.line,
          confidence: topCandidate.score,
        },
        timing: {
          total: totalElapsed,
          sourceMapping: findElapsed,
          agent: agentElapsed,
        },
      });
    } catch (error) {
      logger.error(`Capture failed: ${error}`);
      res.status(500).json({ error: String(error) });
    }
  });

  router.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      ready: sourceMapper.isReady(),
    });
  });

  return router;
}
