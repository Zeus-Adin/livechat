/**
 * Migration 003: Add AI Fields
 * Adds AI-related fields to messages and site settings
 */

import { connectDB } from '../src/connection';
import { MessageModel, SiteModel } from '../src';

export async function up() {
  console.log('Running migration 003: Add AI Fields');

  await connectDB();

  // Add AI fields to messages
  const messageSchema = MessageModel.schema;
  if (!messageSchema.path('aiConfidence')) {
    messageSchema.add({ 
      aiConfidence: { type: Number, min: 0, max: 1 },
      requiresHuman: { type: Boolean, default: false },
    });
    await MessageModel.createIndexes();
    console.log('✅ Added AI fields to Message model');
  }

  // Add AI settings to sites
  const siteSchema = SiteModel.schema;
  if (!siteSchema.path('settings.aiEnabled')) {
    // Settings are nested, so we update the schema
    const settingsSchema = siteSchema.path('settings') as any;
    if (settingsSchema && settingsSchema.schema) {
      if (!settingsSchema.schema.path('aiEnabled')) {
        settingsSchema.schema.add({
          aiEnabled: { type: Boolean, default: true },
          aiAutoReply: { type: Boolean, default: false },
          aiConfidenceThreshold: { type: Number, default: 0.7, min: 0, max: 1 },
        });
        console.log('✅ Added AI settings to Site model');
      }
    }
  }

  console.log('✅ Migration 003 completed');
}

export async function down() {
  console.log('Rolling back migration 003: Add AI Fields');
  console.log('⚠️  Rollback not implemented - fields are optional');
}





