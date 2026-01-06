/**
 * Migration Creator
 * 
 * Creates a new migration file with up/down functions
 * 
 * Usage: tsx packages/db/migrations/create.ts migration-name
 */

import * as fs from 'fs';
import * as path from 'path';

const migrationName = process.argv[2];

if (!migrationName) {
  console.error('Usage: tsx create.ts <migration-name>');
  process.exit(1);
}

const timestamp = Date.now();
const filename = `${String(timestamp).padStart(3, '0')}-${migrationName}.ts`;
const filepath = path.join(__dirname, filename);

const template = `/**
 * Migration ${timestamp}: ${migrationName}
 * 
 * Created: ${new Date().toISOString()}
 */

import { connectDB } from '../src/connection';

export async function up() {
  console.log('Running migration ${timestamp}: ${migrationName}');

  await connectDB();

  // TODO: Implement migration logic
  console.log('✅ Migration ${timestamp} completed');
}

export async function down() {
  console.log('Rolling back migration ${timestamp}: ${migrationName}');
  
  await connectDB();

  // TODO: Implement rollback logic
  console.log('✅ Rollback ${timestamp} completed');
}
`;

fs.writeFileSync(filepath, template);
console.log(`✅ Created migration: ${filename}`);





