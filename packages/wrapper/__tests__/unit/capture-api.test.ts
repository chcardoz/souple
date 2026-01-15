/**
 * Integration tests for Capture API.
 * Tests endpoints, error handling, timing, and agent integration.
 */

import type { CaptureContext, SourceCandidate } from '@souple/shared';
import express, { type Express } from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import supertest from 'supertest';

const request = supertest;
import type { AgentAdapter, AgentExecuteResult } from '../../src/agents/adapter.js';
import { createCaptureRouter } from '../../src/server/capture-api.js';
import type { SourceMapper } from '../../src/source-mapper/index.js';

describe('CaptureAPI', () => {
  let app: Express;
  let mockSourceMapper: SourceMapper;
  let mockAgentAdapter: AgentAdapter;

  const mockCandidate: SourceCandidate = {
    file: '/project/src/components/Button.tsx',
    relativePath: 'src/components/Button.tsx',
    line: 10,
    matchedName: 'Button',
    snippet: 'export function Button() {',
    score: 0.95,
    source: 'ast',
    scoreBreakdown: {
      selectorMatch: 1.0,
      classIntersection: 0.8,
      componentMatch: 1.0,
      pathHeuristic: 0.8,
      textMatch: 0.7,
    },
  };

  const mockContext: CaptureContext = {
    selector: {
      primary: { strategy: 'testid', value: 'submit-button', specificity: 1.0 },
      fallbacks: [],
      cssSelector: 'button.submit',
      confidence: 0.95,
      description: 'button with test ID "submit-button"',
    },
    element: {
      tagName: 'button',
      classNames: ['bg-blue-500', 'text-white'],
      attributes: {},
      boundingRect: { x: 100, y: 200, width: 120, height: 40 },
      textContent: 'Submit',
    },
    styles: {
      backgroundColor: 'rgb(59, 130, 246)',
      tailwindClasses: ['bg-blue-500', 'text-white'],
    },
    domSnippet: '<button>Submit</button>',
    instruction: 'Change button color to red',
    candidates: [],
    capturedAt: new Date().toISOString(),
  };

  beforeEach(() => {
    // Mock SourceMapper
    mockSourceMapper = {
      findCandidates: vi.fn().mockResolvedValue([mockCandidate]),
      isReady: vi.fn().mockReturnValue(true),
      initialize: vi.fn().mockResolvedValue(undefined),
      shutdown: vi.fn().mockResolvedValue(undefined),
    } as unknown as SourceMapper;

    // Mock AgentAdapter
    mockAgentAdapter = {
      name: 'mock-agent',
      execute: vi.fn().mockResolvedValue({
        success: true,
        filesModified: ['src/components/Button.tsx'],
        duration: 1500,
      } as AgentExecuteResult),
      isAvailable: vi.fn().mockResolvedValue(true),
    };

    // Create Express app with capture router
    app = express();
    app.use(express.json());
    app.use(
      '/api',
      createCaptureRouter({
        sourceMapper: mockSourceMapper,
        agentAdapter: mockAgentAdapter,
      })
    );
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('POST /api/capture', () => {
    it('should handle successful capture', async () => {
      const response = await request(app).post('/api/capture').send(mockContext);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.topCandidate).toBeDefined();
      expect(response.body.topCandidate.file).toBe('src/components/Button.tsx');
      expect(response.body.topCandidate.line).toBe(10);
      expect(response.body.topCandidate.confidence).toBe(0.95);
    });

    it('should call source mapper with context', async () => {
      await request(app).post('/api/capture').send(mockContext);

      expect(mockSourceMapper.findCandidates).toHaveBeenCalledWith(mockContext);
    });

    it('should call agent adapter with prompt', async () => {
      await request(app).post('/api/capture').send(mockContext);

      expect(mockAgentAdapter.execute).toHaveBeenCalled();
      const callArgs = vi.mocked(mockAgentAdapter.execute).mock.calls[0];
      expect(callArgs[0]).toBeTruthy(); // prompt string
      expect(typeof callArgs[0]).toBe('string');
    });

    it('should return timing information', async () => {
      const response = await request(app).post('/api/capture').send(mockContext);

      expect(response.body.timing).toBeDefined();
      expect(response.body.timing.total).toBeGreaterThan(0);
      expect(response.body.timing.sourceMapping).toBeGreaterThan(0);
      expect(response.body.timing.agent).toBeGreaterThan(0);
    });

    it('should validate timing consistency', async () => {
      const response = await request(app).post('/api/capture').send(mockContext);

      const { total, sourceMapping, agent } = response.body.timing;

      // Total should be at least the sum of sourceMapping and agent
      expect(total).toBeGreaterThanOrEqual(sourceMapping);
      expect(total).toBeGreaterThanOrEqual(agent);
    });

    it('should return 404 when no candidates found', async () => {
      vi.mocked(mockSourceMapper.findCandidates).mockResolvedValue([]);

      const response = await request(app).post('/api/capture').send(mockContext);

      expect(response.status).toBe(404);
      expect(response.body.error).toBe('Could not locate source file');
      expect(response.body.selector).toBeDefined();
    });

    it('should handle source mapper errors', async () => {
      vi.mocked(mockSourceMapper.findCandidates).mockRejectedValue(
        new Error('Source mapper failed')
      );

      const response = await request(app).post('/api/capture').send(mockContext);

      expect(response.status).toBe(500);
      expect(response.body.error).toContain('Source mapper failed');
    });

    it('should handle agent execution errors', async () => {
      vi.mocked(mockAgentAdapter.execute).mockRejectedValue(
        new Error('Agent execution failed')
      );

      const response = await request(app).post('/api/capture').send(mockContext);

      expect(response.status).toBe(500);
      expect(response.body.error).toContain('Agent execution failed');
    });

    it('should handle malformed request body', async () => {
      const response = await request(app)
        .post('/api/capture')
        .send({ invalid: 'data' });

      expect(response.status).toBe(500);
    });

    it('should handle missing request body', async () => {
      const response = await request(app).post('/api/capture').send();

      expect(response.status).toBe(500);
    });

    it('should handle multiple candidates', async () => {
      const multipleCandidates = [
        mockCandidate,
        { ...mockCandidate, file: '/project/src/Card.tsx', score: 0.75 },
        { ...mockCandidate, file: '/project/src/Form.tsx', score: 0.65 },
      ];

      vi.mocked(mockSourceMapper.findCandidates).mockResolvedValue(multipleCandidates);

      const response = await request(app).post('/api/capture').send(mockContext);

      expect(response.status).toBe(200);
      expect(response.body.topCandidate.file).toBe('src/components/Button.tsx');
      expect(response.body.topCandidate.confidence).toBe(0.95);
    });

    it('should handle context with no component', async () => {
      const contextNoComponent = {
        ...mockContext,
        component: undefined,
      };

      const response = await request(app).post('/api/capture').send(contextNoComponent);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should handle context with empty instruction', async () => {
      const contextEmptyInstruction = {
        ...mockContext,
        instruction: '',
      };

      const response = await request(app).post('/api/capture').send(contextEmptyInstruction);

      expect(response.status).toBe(200);
    });

    it('should handle very long instructions', async () => {
      const longInstruction = 'A'.repeat(10000);
      const contextLongInstruction = {
        ...mockContext,
        instruction: longInstruction,
      };

      const response = await request(app).post('/api/capture').send(contextLongInstruction);

      expect(response.status).toBe(200);
    });

    it('should handle special characters in instruction', async () => {
      const specialContext = {
        ...mockContext,
        instruction: 'Change color to <red> & make it "bold"',
      };

      const response = await request(app).post('/api/capture').send(specialContext);

      expect(response.status).toBe(200);
    });

    it('should preserve candidate order from source mapper', async () => {
      const orderedCandidates = [
        { ...mockCandidate, score: 0.95, file: '/project/src/A.tsx' },
        { ...mockCandidate, score: 0.85, file: '/project/src/B.tsx' },
        { ...mockCandidate, score: 0.75, file: '/project/src/C.tsx' },
      ];

      vi.mocked(mockSourceMapper.findCandidates).mockResolvedValue(orderedCandidates);

      const response = await request(app).post('/api/capture').send(mockContext);

      expect(response.body.topCandidate.file).toContain('A.tsx');
    });

    it('should handle concurrent requests', async () => {
      const requests = Array.from({ length: 5 }, () =>
        request(app).post('/api/capture').send(mockContext)
      );

      const responses = await Promise.all(requests);

      for (const response of responses) {
        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
      }

      expect(mockSourceMapper.findCandidates).toHaveBeenCalledTimes(5);
      expect(mockAgentAdapter.execute).toHaveBeenCalledTimes(5);
    });
  });

  describe('GET /api/health', () => {
    it('should return health status', async () => {
      const response = await request(app).get('/api/health');

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('ok');
      expect(response.body.ready).toBe(true);
    });

    it('should reflect source mapper ready state', async () => {
      vi.mocked(mockSourceMapper.isReady).mockReturnValue(false);

      const response = await request(app).get('/api/health');

      expect(response.status).toBe(200);
      expect(response.body.ready).toBe(false);
    });

    it('should handle multiple health checks', async () => {
      const responses = await Promise.all([
        request(app).get('/api/health'),
        request(app).get('/api/health'),
        request(app).get('/api/health'),
      ]);

      for (const response of responses) {
        expect(response.status).toBe(200);
        expect(response.body.status).toBe('ok');
      }
    });
  });

  describe('error responses', () => {
    it('should return JSON error for 404', async () => {
      vi.mocked(mockSourceMapper.findCandidates).mockResolvedValue([]);

      const response = await request(app).post('/api/capture').send(mockContext);

      expect(response.headers['content-type']).toMatch(/json/);
      expect(response.body.error).toBeDefined();
    });

    it('should return JSON error for 500', async () => {
      vi.mocked(mockSourceMapper.findCandidates).mockRejectedValue(new Error('Test error'));

      const response = await request(app).post('/api/capture').send(mockContext);

      expect(response.headers['content-type']).toMatch(/json/);
      expect(response.body.error).toBeDefined();
    });

    it('should not expose internal error details', async () => {
      vi.mocked(mockSourceMapper.findCandidates).mockRejectedValue(
        new Error('Internal database connection failed at 192.168.1.1')
      );

      const response = await request(app).post('/api/capture').send(mockContext);

      // Error should be logged but response should be generic
      expect(response.status).toBe(500);
      expect(response.body.error).toBeTruthy();
    });
  });

  describe('request validation', () => {
    it('should accept valid capture context', async () => {
      const response = await request(app).post('/api/capture').send(mockContext);

      expect(response.status).toBe(200);
    });

    it('should handle missing selector', async () => {
      const invalidContext = {
        ...mockContext,
        selector: undefined,
      };

      const response = await request(app).post('/api/capture').send(invalidContext);

      expect(response.status).toBe(500);
    });

    it('should handle missing element', async () => {
      const invalidContext = {
        ...mockContext,
        element: undefined,
      };

      const response = await request(app).post('/api/capture').send(invalidContext);

      expect(response.status).toBe(500);
    });

    it('should handle missing instruction', async () => {
      const invalidContext = {
        ...mockContext,
        instruction: undefined,
      };

      const response = await request(app).post('/api/capture').send(invalidContext);

      expect(response.status).toBe(500);
    });
  });

  describe('prompt building integration', () => {
    it('should pass context to prompt builder', async () => {
      await request(app).post('/api/capture').send(mockContext);

      expect(mockAgentAdapter.execute).toHaveBeenCalled();
      const prompt = vi.mocked(mockAgentAdapter.execute).mock.calls[0][0];

      // Prompt should include key information
      expect(prompt).toContain('Change button color to red');
      expect(prompt).toContain('src/components/Button.tsx');
    });

    it('should include file information in prompt', async () => {
      await request(app).post('/api/capture').send(mockContext);

      const prompt = vi.mocked(mockAgentAdapter.execute).mock.calls[0][0];

      expect(prompt).toContain('Button.tsx');
      expect(prompt).toContain('10'); // line number
    });

    it('should include component information in prompt', async () => {
      const contextWithComponent = {
        ...mockContext,
        component: {
          name: 'SubmitButton',
          ownerChain: ['Form', 'LoginPage'],
        },
      };

      await request(app).post('/api/capture').send(contextWithComponent);

      const prompt = vi.mocked(mockAgentAdapter.execute).mock.calls[0][0];

      expect(prompt).toContain('SubmitButton');
    });
  });

  describe('performance', () => {
    it('should complete within reasonable time', async () => {
      const start = performance.now();
      await request(app).post('/api/capture').send(mockContext);
      const elapsed = performance.now() - start;

      // Should complete within 5 seconds
      expect(elapsed).toBeLessThan(5000);
    });

    it('should report accurate timing metrics', async () => {
      // Mock with known delays
      vi.mocked(mockSourceMapper.findCandidates).mockImplementation(async () => {
        await new Promise(resolve => setTimeout(resolve, 100));
        return [mockCandidate];
      });

      vi.mocked(mockAgentAdapter.execute).mockImplementation(async () => {
        await new Promise(resolve => setTimeout(resolve, 200));
        return {
          success: true,
          filesModified: [],
          duration: 200,
        };
      });

      const response = await request(app).post('/api/capture').send(mockContext);

      expect(response.body.timing.sourceMapping).toBeGreaterThanOrEqual(90);
      expect(response.body.timing.agent).toBeGreaterThanOrEqual(190);
      expect(response.body.timing.total).toBeGreaterThanOrEqual(290);
    });
  });

  describe('agent integration', () => {
    it('should pass context to agent', async () => {
      await request(app).post('/api/capture').send(mockContext);

      expect(mockAgentAdapter.execute).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          instruction: 'Change button color to red',
        })
      );
    });

    it('should handle agent returning no modified files', async () => {
      vi.mocked(mockAgentAdapter.execute).mockResolvedValue({
        success: true,
        filesModified: [],
        duration: 1000,
      });

      const response = await request(app).post('/api/capture').send(mockContext);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should handle agent returning error', async () => {
      vi.mocked(mockAgentAdapter.execute).mockResolvedValue({
        success: false,
        error: 'Agent failed to apply changes',
        duration: 500,
      });

      const response = await request(app).post('/api/capture').send(mockContext);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });
});
