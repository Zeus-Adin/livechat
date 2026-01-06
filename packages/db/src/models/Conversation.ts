import mongoose, { Schema, Document } from 'mongoose';
import { Conversation, ConversationStatus } from '@packages/shared';

export interface ConversationDocument extends Omit<Conversation, '_id'>, Document {
  _id: mongoose.Types.ObjectId;
}

const ConversationSchema = new Schema<ConversationDocument>({
  siteId: { 
    type: String, 
    required: true,
    index: true 
  },
  visitorId: { 
    type: String, 
    required: true,
    ref: 'Visitor',
    index: true 
  },
  assignedOperatorId: { 
    type: String, 
    ref: 'Operator',
    index: true 
  },
  status: { 
    type: String, 
    enum: ['open', 'closed', 'waiting'] as ConversationStatus[],
    default: 'open',
    index: true 
  },
  lastMessageAt: { 
    type: Date, 
    default: Date.now,
    index: true 
  },
  unreadCount: { type: Number, default: 0 },
  operatorPresent: { type: Boolean, default: false },
  sharedSecret: String, // Encrypted shared secret for E2EE
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

// Compound indexes for common queries
ConversationSchema.index({ siteId: 1, status: 1, lastMessageAt: -1 });
ConversationSchema.index({ assignedOperatorId: 1, status: 1 });
ConversationSchema.index({ visitorId: 1, status: 1 });

ConversationSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

export const ConversationModel = mongoose.models.Conversation || mongoose.model<ConversationDocument>('Conversation', ConversationSchema);





