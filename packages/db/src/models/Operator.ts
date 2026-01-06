import mongoose, { Schema, Document } from 'mongoose';
import { Operator, OperatorRole } from '@packages/shared';

export interface OperatorDocument extends Omit<Operator, '_id'>, Document {
  _id: mongoose.Types.ObjectId;
}

const OperatorSchema = new Schema<OperatorDocument>({
  siteId: { 
    type: String, 
    required: true,
    index: true 
  },
  name: { type: String, required: true, trim: true },
  email: { 
    type: String, 
    required: true, 
    lowercase: true,
    trim: true,
    index: true 
  },
  role: { 
    type: String, 
    enum: ['admin', 'support'] as OperatorRole[],
    default: 'support' 
  },
  passwordHash: { type: String, required: true },
  publicKey: String, // X25519 public key for E2EE (base64)
  online: { type: Boolean, default: false },
  lastSeenAt: { type: Date, default: Date.now },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

// Compound index for site + email lookup
OperatorSchema.index({ siteId: 1, email: 1 }, { unique: true });
OperatorSchema.index({ siteId: 1, online: 1 });
OperatorSchema.index({ online: 1, lastSeenAt: -1 });

OperatorSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

export const OperatorModel = mongoose.models.Operator || mongoose.model<OperatorDocument>('Operator', OperatorSchema);





