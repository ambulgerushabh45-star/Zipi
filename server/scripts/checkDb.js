import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverDirectory = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(serverDirectory, '../.env') });
dotenv.config({ path: path.resolve(serverDirectory, '../../.env') });

const MONGODB_URI = process.env.MONGODB_URI?.trim();
if (!MONGODB_URI) {
  console.error('MONGODB_URI is missing. Set it in server/.env or the environment before running db:check.');
  process.exit(1);
}

const { default: mongoose } = await import('mongoose');

function safeMongoError(error) {
  return String(error?.message || error)
    .replace(/(mongodb(?:\+srv)?:\/\/)[^\s/@]+@/gi, '$1[credentials-redacted]@');
}

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
  console.log(`Database: ${mongoose.connection.name}`);

  const collections = await mongoose.connection.db
    .listCollections({}, { nameOnly: true })
    .toArray();

  if (collections.length === 0) {
    console.log('No collections found.');
  } else {
    for (const { name } of collections) {
      const count = await mongoose.connection.db.collection(name).countDocuments({});
      console.log(`${name}: ${count} documents`);
    }
  }
} catch (error) {
  console.error(`Database check failed: ${safeMongoError(error)}`);
  process.exitCode = 1;
} finally {
  try {
    await mongoose.disconnect();
  } catch (error) {
    console.error(`MongoDB disconnect failed: ${safeMongoError(error)}`);
    process.exitCode = 1;
  }
}
