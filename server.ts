import 'dotenv/config';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { HttpError } from './server/auth.ts';
import { getAiMode } from './server/mochiService.ts';
import { createMongoStore, getConfiguredMongoUri } from './server/mongoStore.ts';
import { createApiRouter } from './server/routes.ts';
import { createSqliteStore } from './server/sqliteStore.ts';
import type { AppStore } from './server/store.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface SakuraAppInstance {
  app: Express;
  store: AppStore;
  db: DatabaseSync;
  close: () => void;
}

export interface SakuraAsyncAppInstance {
  app: Express;
  store: AppStore;
  close: () => Promise<void>;
}

function getConfiguredAppOrigins(): Set<string> {
  const allowed = new Set<string>();
  const addUrlOrigin = (raw: string | undefined) => {
    if (!raw) return;
    const trimmed = raw.trim();
    if (!trimmed) return;
    try {
      const parsed = new URL(trimmed);
      if (parsed.origin && parsed.origin !== 'null') {
        allowed.add(parsed.origin.toLowerCase());
      }
    } catch {
      // Ignore malformed origin URLs
    }
  };

  addUrlOrigin(process.env.APP_URL);
  const extra = process.env.CORS_ALLOWED_ORIGINS;
  if (extra) {
    for (const part of extra.split(',')) {
      addUrlOrigin(part);
    }
  }
  return allowed;
}

export function isAllowedCorsOrigin(origin: string): boolean {
  const normalized = origin.trim().toLowerCase();
  if (!normalized) return false;
  if (normalized.startsWith('sakuragym://') || normalized.startsWith('capacitor://')) {
    return true;
  }
  try {
    const parsed = new URL(normalized);
    if (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
  } catch {
    return false;
  }
  return getConfiguredAppOrigins().has(normalized);
}

function buildExpressApp(store: AppStore): Express {
  const app = express();

  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin) {
      if (!isAllowedCorsOrigin(origin)) {
        if (req.method === 'OPTIONS') {
          res.status(403).end();
          return;
        }
        next();
        return;
      }
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Max-Age', '86400');

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use(express.json({ limit: '64kb' }));
  app.use('/api', createApiRouter(store));

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Không tìm thấy API endpoint.' });
  });

  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (!req.path.startsWith('/api')) {
      next(err);
      return;
    }
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    if (
      err instanceof SyntaxError &&
      'status' in err &&
      (err as { status?: number }).status === 400
    ) {
      res.status(400).json({ error: 'Dữ liệu JSON không hợp lệ.' });
      return;
    }
    console.error('Unhandled API error:', err);
    res.status(500).json({ error: 'Lỗi máy chủ nội bộ. Vui lòng thử lại sau.' });
  });

  return app;
}

export function createApp(dbPath?: string): SakuraAppInstance {
  const store = createSqliteStore(dbPath);
  const app = buildExpressApp(store);

  return {
    app,
    store,
    db: store.db,
    close: () => {
      store.close();
    },
  };
}

export async function createAppAsync(options?: {
  dbPath?: string;
  mongoUri?: string;
  mongoDbName?: string;
}): Promise<SakuraAsyncAppInstance> {
  const mongoUri = options?.mongoUri?.trim() || getConfiguredMongoUri();
  const store: AppStore = mongoUri
    ? await createMongoStore(mongoUri, options?.mongoDbName)
    : createSqliteStore(options?.dbPath);
  const app = buildExpressApp(store);

  return {
    app,
    store,
    close: async () => {
      await store.close();
    },
  };
}

async function startServer(): Promise<void> {
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';
  const { app, store, close } = await createAppAsync();

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `SakuraGym server running at http://localhost:${PORT} (db=${store.dbType}, ai=${getAiMode()})`
    );
  });

  const shutdown = () => {
    server.close(() => {
      void close().finally(() => {
        process.exit(0);
      });
    });
  };

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

const isDirectRun =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === __filename;

if (isDirectRun) {
  void startServer();
}
