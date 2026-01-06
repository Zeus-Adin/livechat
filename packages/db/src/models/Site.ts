import mongoose, { Schema, Document } from 'mongoose';
import { Site, SiteSettings } from '@packages/shared';

export interface SiteDocument extends Omit<Site, '_id'>, Document {
  _id: mongoose.Types.ObjectId;
}

const SiteSettingsSchema = new Schema<SiteSettings>({
  themeColor: { type: String, default: '#007bff' },
  position: { 
    type: String, 
    enum: ['bottom-right', 'bottom-left', 'top-right', 'top-left'],
    default: 'bottom-right' 
  },
  welcomeMessage: { type: String, default: 'Hello! How can we help you today?' },
  offlineMessage: { type: String, default: 'We are currently offline. Please leave a message and we will get back to you soon.' },
  aiEnabled: { type: Boolean, default: true },
  aiAutoReply: { type: Boolean, default: false },
  aiConfidenceThreshold: { type: Number, default: 0.7, min: 0, max: 1 },
}, { _id: false });

const SiteSchema = new Schema<SiteDocument>({
  name: { type: String, required: true, trim: true },
  widgetKey: { 
    type: String, 
    required: true, 
    unique: true
  },
  apiKey: { type: String, required: true }, // Hashed
  allowedDomains: [{ type: String, trim: true }],
  settings: { type: SiteSettingsSchema, default: () => ({}) },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

// Indexes for performance
// Note: widgetKey already has unique: true which creates an index
SiteSchema.index({ createdAt: -1 });

// Update timestamp on save
SiteSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

export const SiteModel = mongoose.models.Site || mongoose.model<SiteDocument>('Site', SiteSchema);

