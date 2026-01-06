/**
 * Message Model
 * Stores messages as an array per visitorId
 * Each message in the array has {sender: 'operator' | 'user', msg: string, timestamp: Date}
 */

import mongoose, { Schema, Document } from 'mongoose';

export interface IMessageItem {
  sender: 'operator' | 'visitor' | 'system' | 'ai' | 'user'; // 'user' kept for backward compatibility
  msg: string;
  timestamp: Date;
  messageId?: string; // Optional ID for tracking
  encrypted?: boolean;
  iv?: string;
  keyId?: string;
  aiConfidence?: number;
  requiresHuman?: boolean;
}

export interface IMessage extends Document {
  visitorId: mongoose.Types.ObjectId;
  conversationId?: mongoose.Types.ObjectId; // Optional reference to conversation
  messages: IMessageItem[];
  createdAt: Date;
  updatedAt: Date;
}

const MessageItemSchema = new Schema<IMessageItem>(
  {
    sender: {
      type: String,
      enum: ['operator', 'visitor', 'system', 'ai', 'user'], // 'user' kept for backward compatibility
      required: true,
    },
    msg: {
      type: String,
      required: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
    messageId: {
      type: String,
    },
    encrypted: {
      type: Boolean,
      default: false,
    },
    iv: String,
    keyId: String,
    aiConfidence: {
      type: Number,
      min: 0,
      max: 1,
    },
    requiresHuman: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

const MessageSchema = new Schema<IMessage>(
  {
    visitorId: {
      type: Schema.Types.ObjectId,
      ref: 'Visitor',
      required: true,
      unique: true, // Unique constraint
    },
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: 'Conversation',
    },
    messages: {
      type: [MessageItemSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// Indexes (visitorId unique index is already defined in schema, so we don't duplicate it)
MessageSchema.index({ conversationId: 1 });
MessageSchema.index({ 'messages.timestamp': 1 });

// Clear existing model if it exists to avoid schema conflicts
if (mongoose.models.Message) {
  delete mongoose.models.Message;
}

export const MessageModel = mongoose.model<IMessage>('Message', MessageSchema);
