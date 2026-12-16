import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const PORT = Number(process.env.PORT || 5000);
const MONGODB_URI = process.env.MONGODB_URI?.trim();
if (!MONGODB_URI) {
  console.error('MONGODB_URI is missing. Set it in server/.env or the environment before starting the API.');
  process.exit(1);
}

const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://172.27.182.87:5173',
];
const ALLOWED_ORIGINS = new Set(
  [
    ...DEFAULT_ALLOWED_ORIGINS,
    process.env.FRONTEND_URL,
    process.env.CLIENT_ORIGIN,
    process.env.CORS_ORIGIN,
  ]
    .filter(Boolean)
    .flatMap((origins) => origins.split(','))
    .map((origin) => origin.trim())
    .map((origin) => origin.replace(/\/$/, ''))
    .filter(Boolean)
);

const [
  { default: cors },
  { default: express },
  { default: helmet },
  { default: mongoose },
  { default: cookieParser },
  { default: inquiryRoutes },
  { default: orderRoutes },
  { default: authRoutes },
  { default: Inquiry },
  { default: Order },
  { default: Product },
  { verifySmtp },
] = await Promise.all([
  import('cors'),
  import('express'),
  import('helmet'),
  import('mongoose'),
  import('cookie-parser'),
  import('./routes/inquiries.js'),
  import('./routes/orders.js'),
  import('./routes/auth.js'),
  import('./models/Inquiry.js'),
  import('./models/Order.js'),
  import('./models/Product.js'),
  import('./utils/mailer.js'),
]);

const app = express();
let httpServer;
let shuttingDown = false;

function safeMongoError(error) {
  return String(error?.message || error)
    .replace(/(mongodb(?:\+srv)?:\/\/)[^\s/@]+@/gi, '$1[credentials-redacted]@');
}

mongoose.connection.on('error', (error) => {
  console.error(`MongoDB connection error: ${safeMongoError(error)}`);
});

mongoose.connection.on('disconnected', () => {
  console.warn('MongoDB disconnected.');
});

app.set('trust proxy', 1);

app.use(
  helmet({
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    },
  })
);

if (process.env.NODE_ENV === 'production') {
  app.use((req, res, next) => {
    if (req.secure) return next();
    return res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
  });
}

app.use(
  cors({
    origin(reqOrigin, callback) {
      if (!reqOrigin || ALLOWED_ORIGINS.has(reqOrigin)) {
        return callback(null, true);
      }
      if (process.env.NODE_ENV === 'production' && reqOrigin && !/^https:\/\//i.test(reqOrigin)) {
        return callback(new Error('HTTPS origin required'));
      }
      return callback(null, false);
    },
    methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'x-admin-key'],
    optionsSuccessStatus: 204,
  })
);

app.use(express.json({ limit: '50kb' }));
app.use(cookieParser());

// JSON parse and body-limit error handling
app.use((err, _req, res, next) => {
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request payload exceeds the 50kb limit.' });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Malformed JSON payload.' });
  }
  return next(err);
});

app.get('/api/health', (_req, res) => {
  const readyState = mongoose.connection.readyState;
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  const db = states[readyState] || 'unknown';
  const ok = readyState === 1;
  return res.status(ok ? 200 : 503).json({ ok, db, readyState });
});

app.use('/api', inquiryRoutes);
app.use('/api', orderRoutes);
app.use('/api/auth', authRoutes);

async function connectWithRetries() {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    if (shuttingDown) throw new Error('Startup interrupted by shutdown signal.');
    try {
      await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
      console.log('MongoDB connected.');
      return;
    } catch (error) {
      lastError = error;
      console.error(`MongoDB connection attempt ${attempt} of 3 failed: ${safeMongoError(error)}`);
      if (attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
      }
    }
  }

  throw lastError || new Error('MongoDB connection failed after 3 attempts.');
}

async function start() {
  await connectWithRetries();
  if (shuttingDown) return;

  await Promise.all([
    Inquiry.createIndexes(),
    Order.createIndexes(),
    Product.createIndexes(),
  ]);
  console.log('MongoDB collection indexes are ready.');
  if (shuttingDown) return;

  await verifySmtp();

  if (shuttingDown) return;
  httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log('ZIPI Drones & Controls API listening.');
  });
}

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}; shutting down the API and MongoDB connection.`);

  let shutdownFailed = false;
  if (httpServer) {
    try {
      await new Promise((resolve, reject) => {
        httpServer.close((error) => (error ? reject(error) : resolve()));
      });
    } catch (error) {
      console.error(`API shutdown error: ${safeMongoError(error)}`);
      shutdownFailed = true;
    }
  }

  try {
    await mongoose.disconnect();
    console.log('MongoDB connection closed.');
  } catch (error) {
    console.error(`MongoDB shutdown error: ${safeMongoError(error)}`);
    shutdownFailed = true;
  }

  if (shutdownFailed) {
    process.exitCode = 1;
  }
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

start().catch(async (error) => {
  if (!shuttingDown) {
    console.error(`API startup failed: ${safeMongoError(error)}`);
    try {
      await mongoose.disconnect();
    } catch (disconnectError) {
      console.error(`MongoDB cleanup error: ${safeMongoError(disconnectError)}`);
    }
    process.exitCode = 1;
  }
});
