import path from 'node:path';
import { existsSync } from 'node:fs';
import express, { Express } from 'express';
import cors from 'cors';
import { AiCompletionClient, EnvAiCompletionClient } from './ai/provider.ts';
import { createAnalyzeRouter } from './routes/analyze.ts';

export function createApp(aiClient: AiCompletionClient = new EnvAiCompletionClient()): Express {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '256kb' }));

  app.use('/api', createAnalyzeRouter(aiClient));

  const distDir = path.resolve(process.cwd(), 'dist');
  if (process.env.NODE_ENV === 'production' && existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}
