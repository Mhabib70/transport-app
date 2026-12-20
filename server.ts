import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createApiRouter } from './server/routes.ts';
import { createTransportRouter } from './server/transport-routes.ts';

// Runs the Bale bot as a child process of the site server so both share one
// host. Enabled automatically when BALE_BOT_TOKEN is set in the environment;
// set BOT_EMBED=false to run the bot standalone instead.
function startEmbeddedBot() {
  if (!process.env.BALE_BOT_TOKEN || process.env.BOT_EMBED === 'false') {
    return;
  }
  const botEntry = path.resolve(process.cwd(), 'bale-bot', 'index.js');
  if (!fs.existsSync(botEntry)) {
    console.warn('BALE_BOT_TOKEN is set but bale-bot/index.js was not found; skipping embedded bot.');
    return;
  }
  const botPort = process.env.BOT_HEALTH_PORT || '3001';
  let child: ReturnType<typeof spawn> | null = null;
  let stopped = false;
  const launch = () => {
    if (stopped) return;
    child = spawn(process.execPath, [botEntry], {
      cwd: process.cwd(),
      // The bot must not bind the site's own port: always give the child its
      // dedicated health-server port, whatever the parent environment says.
      env: { ...process.env, PORT: botPort },
      stdio: 'inherit',
    });
    child.on('exit', (code, signal) => {
      if (stopped) return;
      console.error(`Bale bot process exited (code=${code ?? '-'} signal=${signal ?? '-'}); restarting in 10s`);
      setTimeout(launch, 10_000);
    });
  };
  launch();
  process.once('SIGTERM', () => {
    stopped = true;
    if (child) child.kill('SIGTERM');
    process.exit(0);
  });
  console.log(`Embedded Bale bot enabled (health port ${botPort}).`);
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.set('trust proxy', 1);
  // Larger body parser scoped strictly to document binary uploads (max ~5MB binary => ~7MB JSON)
  app.use('/api/admin/orders/:id/documents', express.json({ limit: '8mb' }));
  // Bot image uploads arrive base64-encoded inside JSON (~5MB binary => ~7MB JSON)
  app.use('/api/bot/media', express.json({ limit: '8mb' }));
  app.use(express.json({ limit: '1mb' }));

  // Mount REST API
  app.use('/api', createApiRouter());
  app.use('/api', createTransportRouter());

  if (!isProd) {
    // Dev-only dependency: loaded dynamically so production bundles never
    // need vite to be installed or resolvable at startup.
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ...(disableHmr ? { hmr: false, ws: false } : { hmr: { server: httpServer } }),
      },
      appType: 'spa',
    });

    if (disableHmr) {
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const result = await vite.transformRequest('/@vite/client');
          if (!result?.code) {
            next();
            return;
          }
          const patched = result.code.replace(
            /transport\.connect\(createHMRHandler\(handleMessage\)\);?/g,
            '/* HMR disabled */'
          );
          res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
          res.send(patched);
        } catch (err) {
          next(err);
        }
      });
    }

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Not found');
      }
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
    startEmbeddedBot();
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
