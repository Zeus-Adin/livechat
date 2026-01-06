import mongoose, { Schema, Document } from 'mongoose';
import { Visitor, VisitorMetadata } from '@packages/shared';

export interface VisitorDocument extends Omit<Visitor, '_id'>, Document {
  _id: mongoose.Types.ObjectId;
}

const VisitorMetadataSchema = new Schema<VisitorMetadata>({
  userAgent: String,
  ip: String,
  country: String,
  referrer: String,
  pageUrl: String,
  language: String,
}, { _id: false });

const VisitorSchema = new Schema<VisitorDocument>({
  siteId: { 
    type: String, 
    required: true,
    index: true 
  },
  sessionId: { 
    type: String, 
    required: true,
    index: true 
  },
  metadata: { type: VisitorMetadataSchema, default: () => ({}) },
  publicKey: String, // X25519 public key for E2EE (base64)
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

// Compound index for site + session lookup
VisitorSchema.index({ siteId: 1, sessionId: 1 }, { unique: true });
VisitorSchema.index({ siteId: 1, createdAt: -1 });

VisitorSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

export const VisitorModel = mongoose.models.Visitor || mongoose.model<VisitorDocument>('Visitor', VisitorSchema);





