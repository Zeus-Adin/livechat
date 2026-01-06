/**
 * Migration Runner
 * 
 * Runs all pending migrations in order.
 * Tracks applied migrations in a migrations collection.
 */

// Load environment variables from .env file FIRST
import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';
import { pathToFileURL } from 'url';

// Find .env file in project root (3 levels up from packages/db/migrations)
const envPath = path.resolve(__dirname, '../../../.env');
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
  console.log(`📄 Loaded .env from: ${envPath}`);
} else {
  // Try alternative locations
  const altPaths = [
    path.resolve(__dirname, '../../.env'),
    path.resolve(process.cwd(), '.env'),
  ];
  let loaded = false;
  for (const altPath of altPaths) {
    if (fs.existsSync(altPath)) {
      dotenv.config({ path: altPath });
      console.log(`📄 Loaded .env from: ${altPath}`);
      loaded = true;
      break;
    }
  }
  if (!loaded) {
    console.warn('⚠️  No .env file found. Using environment variables from system.');
  }
}

// Now import other modules after env is loaded
import { connectDB } from '../src/connection';
import { connect, Schema, model } from 'mongoose';

interface Migration {
  _id: string;
  name: string;
  appliedAt: Date;
}

const MigrationSchema = new Schema({
  name: { type: String, required: true, unique: true },
  appliedAt: { type: Date, default: Date.now },
});

const MigrationModel = model<Migration>('Migration', MigrationSchema);

/**
 * Get all migration files
 */
function getMigrations(): string[] {
  const migrationsDir = __dirname;
  const files = fs.readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.ts') && file !== 'run.ts' && file !== 'create.ts')
    .sort();
  return files;
}

/**
 * Run a single migration
 */
async function runMigration(filename: string): Promise<void> {
  const migrationName = path.basename(filename, '.ts');
  
  // Check if already applied
  const existing = await MigrationModel.findOne({ name: migrationName });
  if (existing) {
    console.log(`⏭️  Migration ${migrationName} already applied, skipping`);
    return;
  }

  console.log(`\n🔄 Running migration: ${migrationName}`);

  try {
    // Import migration
    // Convert Windows path to file:// URL for dynamic imports
    const migrationPath = path.join(__dirname, filename);
    const migrationUrl = path.isAbsolute(migrationPath)
      ? pathToFileURL(migrationPath).href
      : migrationPath;
    const migration = await import(migrationUrl);

    if (typeof migration.up !== 'function') {
      throw new Error(`Migration ${migrationName} does not export an 'up' function`);
    }

    // Run migration
    await migration.up();

    // Record as applied
    await MigrationModel.create({
      name: migrationName,
      appliedAt: new Date(),
    });

    console.log(`✅ Migration ${migrationName} completed successfully`);
  } catch (error) {
    console.error(`❌ Migration ${migrationName} failed:`, error);
    throw error;
  }
}

/**
 * Main migration runner
 */
async function runMigrations() {
  try {
    await connectDB();
    console.log('🚀 Starting migrations...\n');

    const migrations = getMigrations();
    console.log(`Found ${migrations.length} migration(s)\n`);

    for (const migration of migrations) {
      await runMigration(migration);
    }

    console.log('\n✅ All migrations completed successfully');
    process.exit(0);
  } catch (error) {
    console.error('\n❌ Migration failed:', error);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  runMigrations();
}

export { runMigrations };

