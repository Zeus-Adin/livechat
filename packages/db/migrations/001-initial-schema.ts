/**
 * Migration 001: Initial Schema
 * Creates all base collections and indexes
 */

import { connectDB } from '../src/connection';
import { SiteModel, VisitorModel, ConversationModel, MessageModel, OperatorModel } from '../src';

export async function up() {
  console.log('Running migration 001: Initial Schema');

  await connectDB();

  // Create indexes for all models
  // Use createIndexes with { background: true } to avoid conflicts
  // This will skip indexes that already exist

  try {
    // Sites
    await SiteModel.createIndexes({ background: true });
    console.log('✅ Site indexes created');
  } catch (error: any) {
    if (error.code !== 86) { // 86 = IndexKeySpecsConflict
      throw error;
    }
    console.log('⏭️  Site indexes already exist, skipping');
  }

  try {
    // Visitors
    await VisitorModel.createIndexes({ background: true });
    console.log('✅ Visitor indexes created');
  } catch (error: any) {
    if (error.code !== 86) {
      throw error;
    }
    console.log('⏭️  Visitor indexes already exist, skipping');
  }

  try {
    // Conversations
    await ConversationModel.createIndexes({ background: true });
    console.log('✅ Conversation indexes created');
  } catch (error: any) {
    if (error.code !== 86) {
      throw error;
    }
    console.log('⏭️  Conversation indexes already exist, skipping');
  }

  try {
    // Messages
    await MessageModel.createIndexes({ background: true });
    console.log('✅ Message indexes created');
  } catch (error: any) {
    if (error.code !== 86) {
      throw error;
    }
    console.log('⏭️  Message indexes already exist, skipping');
  }

  try {
    // Operators
    await OperatorModel.createIndexes({ background: true });
    console.log('✅ Operator indexes created');
  } catch (error: any) {
    if (error.code !== 86) {
      throw error;
    }
    console.log('⏭️  Operator indexes already exist, skipping');
  }

  console.log('✅ Migration 001 completed');
}

export async function down() {
  console.log('Rolling back migration 001: Initial Schema');
  // In production, you might want to drop collections
  // For safety, we'll just log
  console.log('⚠️  Rollback not implemented for initial schema');
}

