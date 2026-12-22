import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '.env') });

// ============================================================
// REQUIRED SECRET VALIDATION (fail fast, no values printed)
// ============================================================
const REQUIRED_SECRETS = [
  { name: 'MONGODB_URI', minLen: 10 },
  { name: 'JWT_ACCESS_SECRET', minLen: 64 },
  { name: 'JWT_REFRESH_SECRET', minLen: 64 },
  { name: 'CODE_PEPPER', minLen: 64 },
  { name: 'CLIENT_ORIGIN', minLen: 10 },
];

for (const secret of REQUIRED_SECRETS) {
  const value = process.env[secret.name];
  if (!value || value.length < secret.minLen) {
    console.error(`Missing or too short required secret: ${secret.name} (minimum ${secret.minLen} chars)`);
    process.exit(1);
  }
}

const PORT = Number(process.env.PORT || 5000);
const MONGODB_URI = process.env.MONGODB_URI.trim();
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN.trim();

const [
  { default: cors },
  { default: express },
  { default: helmet },
  { default: mongoose },
  { default: cookieParser },
  { default: rateLimit },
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
  import('express-rate-limit'),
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

// ============================================================
// SECURITY MIDDWARE - MUST BE FIRST (before any rate limiters/routes)
// ============================================================
app.set('trust proxy', 1);

// Disable X-Powered-By immediately (before any response can be sent)
app.disable('x-powered-by');

// Helmet with CSP, HSTS, no x-powered-by, Referrer-Policy, Permissions-Policy
// Applied BEFORE any rate limiter so even 429 responses carry safe headers
app.use(
  helmet({
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        fontSrc: ["'self'"],
        connectSrc: ["'self'"],
        frameSrc: ["'none'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
    },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    permissionsPolicy: {
      accelerometer: [],
      camera: [],
      geolocation: [],
      gyroscope: [],
      magnetometer: [],
      microphone: [],
      payment: [],
      usb: [],
    },
    crossOriginEmbedderPolicy: false,
    hidePoweredBy: true,
  })
);

// Global rate limiter (~300 requests per 15 minutes per IP)
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please wait 15 minutes.' },
  skip: () => process.env.NODE_ENV === 'test',
});
app.use(globalLimiter);

// Force HTTPS in production
if (process.env.NODE_ENV === 'production') {
  app.use((req, res, next) => {
    if (req.secure) return next();
    return res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
  });
}

// CORS: only CLIENT_ORIGIN, credentials enabled, no wildcard
const corsOptions = {
  origin: CLIENT_ORIGIN,
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'x-csrf-token'],
  optionsSuccessStatus: 204,
};
app.use(cors(corsOptions));

// Body parsing with size limits
app.use(express.json({ limit: '50kb' }));

// Stricter limit for auth routes (10kb)
app.use('/api/auth', express.json({ limit: '10kb' }));

app.use(cookieParser());

// JSON parse and body-limit error handling
app.use((err, _req, res, next) => {
  if (err?.type === 'entity.too.large') {
    const limit = err.limit || '50kb';
    return res.status(413).json({ error: `Request payload exceeds the ${limit} limit.` });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Malformed JSON payload.' });
  }
  return next(err);
});

// ============================================================
// GLOBAL MIDDLEWARE
// ============================================================
import { csrfTokenMiddleware, csrfProtection, getCsrfTokenEndpoint } from './middleware/csrf.js';
import { nosqlSanitizer } from './middleware/nosqlSanitizer.js';
import { auditLog } from './middleware/audit.js';

// CSRF token cookie on all responses
app.use(csrfTokenMiddleware);

// NoSQL sanitizer on auth and form routes
app.use('/api/auth', nosqlSanitizer);
app.use('/api/inquiries', nosqlSanitizer);
app.use('/api/orders', nosqlSanitizer);

// CSRF protection on all state-changing routes (except safe methods)
app.use((req, res, next) => {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (!safeMethods.includes(req.method)) {
    return csrfProtection(req, res, next);
  }
  next();
});

// Audit logging on auth routes
app.use('/api/auth', auditLog('auth_request'));

// ============================================================
// ROUTES
// ============================================================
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

// GET /api/csrf-token - returns CSRF token in JSON and sets/refreshes cookie
// Rate-limited to prevent abuse
app.get('/api/csrf-token', csrfTokenMiddleware, getCsrfTokenEndpoint);

// Auth routes (CSRF + nosql + audit already applied)
app.use('/api/auth', authRoutes);

// Inquiry routes (CSRF + nosql applied globally)
// Admin inquiry routes will use requireRole middleware
app.use('/api', inquiryRoutes);

// Order routes (CSRF + nosql applied globally)
// Admin order routes will use requireRole middleware
app.use('/api', orderRoutes);

// ============================================================
// 404 HANDLER (must be after all routes)
// ============================================================
app.use((_req, res) => {
  return res.status(404).json({ error: 'Not found' });
});

// ============================================================
// ERROR HANDLING (must be last)
// ============================================================
app.use((err, _req, res, _next) => {
  // Log full error internally (no secrets due to safeMongoError)
  console.error('Unhandled error:', err);
  // In production, never leak stack traces or file paths
  if (process.env.NODE_ENV === 'production') {
    return res.status(500).json({ error: 'Server error' });
  }
  // In development, include minimal error info for debugging
  return res.status(500).json({ error: 'Internal server error.', details: err?.message });
});

// ============================================================
// STARTUP & SHUTDOWN
// ============================================================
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
      const msg = String(error?.message || error);
      let verdict = '';
      let fix = '';

      if (msg.includes('Authentication failed') || msg.includes('bad auth') || msg.includes('auth failed')) {
        verdict = 'Bad authentication';
        fix = 'Wrong user or password. Check Atlas database user credentials.';
      } else if (msg.includes('ENOTFOUND') || msg.includes('getaddrinfo') || msg.includes('DNS') || msg.includes('querySrv')) {
        verdict = 'DNS/host not found';
        fix = 'Typo in host, or network blocks DNS lookup. Try standard non-SRV string: mongodb://user:pass@host:port/db';
      } else if (msg.includes('IP') && msg.includes('not allowed') || msg.includes('whitelist') || msg.includes('network access')) {
        verdict = 'IP not allowed';
        fix = 'Add the current IP in Atlas Network Access (Security > Network Access).';
      } else if (msg.includes('ECONNREFUSED') || msg.includes('connection refused')) {
        verdict = 'Connection refused';
        fix = 'No server at that host/port. For local, run mongod or `npm run dev:db`. For Atlas, check host/port.';
      } else if (msg.includes('timeout') || msg.includes('timed out') || msg.includes('serverSelectionTimeoutMS')) {
        verdict = 'Timeout';
        fix = 'Firewall or network issue. Check VPN, corporate firewall, or Atlas cluster status.';
      } else {
        verdict = 'Unknown error';
        fix = `Raw error (redacted): ${safeMongoError(msg)}`;
      }

      console.error(`MongoDB connection attempt ${attempt} of 3 failed: ${verdict}`);
      console.error(`  Hint: ${fix}`);
      console.error(`  Run: node scripts/check-db.js for full diagnostics.`);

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
  await new Promise((resolve, reject) => {
    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log(`ZIPI Drones & Controls API listening on port ${PORT}.`);
      resolve();
    });
    server.once('error', reject);
    httpServer = server;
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