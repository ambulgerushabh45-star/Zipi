/**
 * Development-only embedded MongoDB using mongodb-memory-server.
 * Refuses to run when NODE_ENV=production.
 * Starts MongoMemoryServer on fixed port 27017 bound to 127.0.0.1,
 * with persistent data in server/.dev-data using wiredTiger.
 */

import { MongoMemoryServer } from 'mongodb-memory-server';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:net';

const __filename = fileURLToPath(import.meta.url);
const __dirname = join(__filename, '..');

if (process.env.NODE_ENV === 'production') {
  console.error('❌ dev-db must not run in production. Use a hosted MongoDB (Atlas) via MONGODB_URI.');
  process.exit(1);
}

const DATA_DIR = join(__dirname, '..', '.dev-data');
const PORT = 27000;
const HOST = '127.0.0.1';

async function ensureDataDir() {
  try {
    await mkdir(DATA_DIR, { recursive: true });
  } catch {
    // ignore
  }
}

function checkPortInUse(port, host) {
  return new Promise((resolve) => {
    try {
      const testServer = createServer();
      testServer.once('error', (err) => {
        if (err.code === 'EADDRINUSE') resolve(true);
        else resolve(false);
      });
      testServer.once('listening', () => {
        testServer.close();
        resolve(false);
      });
      testServer.listen(port, host);
    } catch {
      resolve(false);
    }
  });
}

async function main() {
  await ensureDataDir();

  // Check if port is already in use
  const portInUse = await checkPortInUse(PORT, HOST);

  if (portInUse) {
    console.error(`❌ Port ${PORT} is already in use. Is another MongoDB instance running?`);
    process.exit(1);
  }

  console.log('Starting embedded MongoDB for development...');
  console.log('First run will download MongoDB binaries (~100 MB) — requires internet connection.');

  let mongod;
  try {
    mongod = await MongoMemoryServer.create({
      instance: {
        port: PORT,
        ip: HOST,
        dbName: 'zipi_dev',
        storageEngine: 'wiredTiger',
        args: [
          '--wiredTigerCacheSizeGB=1',
          '--noJournal',
        ],
      },
      binary: {
        downloadDir: join(DATA_DIR, 'mongodb-binaries'),
      },
      autoStart: true,
    });
  } catch (err) {
    if (err.message?.includes('download') || err.message?.includes('ENOTFOUND') || err.message?.includes('ECONNREFUSED')) {
      console.error('❌ Failed to download MongoDB binaries. Ensure internet access for first run (~100 MB).');
    } else {
      console.error('❌ Failed to start embedded MongoDB:', err.message);
    }
    process.exit(1);
  }

  const uri = mongod.getUri();
  console.log(`✅ Dev MongoDB running at ${uri} (database zipi_dev)`);
  console.log('Press Ctrl+C to stop.');

  const shutdown = async (signal) => {
    console.log(`\n${signal} received. Shutting down...`);
    try {
      await mongod.stop();
      console.log('Embedded MongoDB stopped.');
    } catch {
      // ignore
    }
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('❌ Unexpected error:', err);
  process.exit(1);
});