/**
 * Migration 002: Add Encryption Fields
 * Adds encryption-related fields to existing collections
 */

import { connectDB } from '../src/connection';
import { VisitorModel, OperatorModel, ConversationModel, MessageModel } from '../src';

export async function up() {
  console.log('Running migration 002: Add Encryption Fields');

  await connectDB();

  // Add publicKey to visitors (if not exists)
  const visitorSchema = VisitorModel.schema;
  if (!visitorSchema.path('publicKey')) {
    visitorSchema.add({ publicKey: String });
    await VisitorModel.createIndexes();
    console.log('✅ Added publicKey to Visitor model');
  }

  // Add publicKey to operators (if not exists)
  const operatorSchema = OperatorModel.schema;
  if (!operatorSchema.path('publicKey')) {
    operatorSchema.add({ publicKey: String });
    await OperatorModel.createIndexes();
    console.log('✅ Added publicKey to Operator model');
  }

  // Add sharedSecret to conversations (if not exists)
  const conversationSchema = ConversationModel.schema;
  if (!conversationSchema.path('sharedSecret')) {
    conversationSchema.add({ sharedSecret: String });
    await ConversationModel.createIndexes();
    console.log('✅ Added sharedSecret to Conversation model');
  }

  // Add encryption fields to messages (if not exists)
  const messageSchema = MessageModel.schema;
  if (!messageSchema.path('encrypted')) {
    messageSchema.add({ encrypted: { type: Boolean, default: false } });
  }
  if (!messageSchema.path('iv')) {
    messageSchema.add({ iv: String });
  }
  if (!messageSchema.path('keyId')) {
    messageSchema.add({ keyId: String });
  }
  await MessageModel.createIndexes();
  console.log('✅ Added encryption fields to Message model');

  console.log('✅ Migration 002 completed');
}

export async function down() {
  console.log('Rolling back migration 002: Add Encryption Fields');
  // In production, you might remove these fields
  console.log('⚠️  Rollback not implemented - fields are optional');
}





