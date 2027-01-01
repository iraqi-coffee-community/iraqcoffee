import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import uploadImageHandler from './api/upload-image';
import publicCafesHandler from './api/public/cafes';
import publicRoasteriesHandler from './api/public/roasteries';
import publicCropsHandler from './api/public/crops';
import publicSuppliersHandler from './api/public/suppliers';
import publicRecipesHandler from './api/public/recipes';
import publicGrindersHandler from './api/public/grinders';
import publicLessonsHandler from './api/public/lessons';
import publicEventsHandler from './api/public/events';
import publicContestsHandler from './api/public/contests';
import publicMarketHandler from './api/public/market';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  // Allow up to 6mb JSON wire payload so /api/upload-image enforces its exact 4MB binary cap with Arabic 413 response
  app.use(express.json({ limit: '6mb' }));

  // Mount Vercel API routes identically for local/preview runtime
  app.all('/api/upload-image', async (req, res) => {
    await uploadImageHandler(req, res);
  });

  app.get('/api/public/cafes', async (req, res) => {
    await publicCafesHandler(req, res);
  });
  app.get('/api/public/roasteries', async (req, res) => {
    await publicRoasteriesHandler(req, res);
  });
  app.get('/api/public/crops', async (req, res) => {
    await publicCropsHandler(req, res);
  });
  app.get('/api/public/suppliers', async (req, res) => {
    await publicSuppliersHandler(req, res);
  });
  app.get('/api/public/recipes', async (req, res) => {
    await publicRecipesHandler(req, res);
  });
  app.get('/api/public/grinders', async (req, res) => {
    await publicGrindersHandler(req, res);
  });
  app.get('/api/public/lessons', async (req, res) => {
    await publicLessonsHandler(req, res);
  });
  app.get('/api/public/events', async (req, res) => {
    await publicEventsHandler(req, res);
  });
  app.get('/api/public/contests', async (req, res) => {
    await publicContestsHandler(req, res);
  });
  app.get('/api/public/market', async (req, res) => {
    await publicMarketHandler(req, res);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
