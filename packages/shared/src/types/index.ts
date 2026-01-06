/**
 * Shared TypeScript types for ChatLive platform
 * Used across web app, widget, and backend services
 */

export type SiteId = string;
export type VisitorId = string;
export type ConversationId = string;
export type MessageId = string;
export type OperatorId = string;

export type SenderType = 'visitor' | 'operator' | 'system' | 'ai';

export type ConversationStatus = 'open' | 'closed' | 'waiting';

export type OperatorRole = 'admin' | 'support';

export interface Site {
  _id: string;
  name: string;
  widgetKey: string; // Public key for widget authentication
  apiKey: string; // Hashed private API key
  allowedDomains: string[];
  settings: SiteSettings;
  createdAt: Date;
  updatedAt: Date;
}

export interface SiteSettings {
  themeColor: string;
  position: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
  welcomeMessage: string;
  offlineMessage: string;
  aiEnabled: boolean;
  aiAutoReply: boolean;
  aiConfidenceThreshold: number; // 0-1, minimum confidence for auto-reply
}

export interface Visitor {
  _id: string;
  siteId: SiteId;
  sessionId: string; // Persistent session identifier
  metadata: VisitorMetadata;
  publicKey?: string; // X25519 public key for E2EE
  createdAt: Date;
  updatedAt: Date;
}

export interface VisitorMetadata {
  userAgent?: string;
  ip?: string;
  country?: string;
  referrer?: string;
  pageUrl?: string;
  language?: string;
}

export interface Conversation {
  _id: string;
  siteId: SiteId;
  visitorId: VisitorId;
  assignedOperatorId?: OperatorId;
  status: ConversationStatus;
  lastMessageAt: Date;
  unreadCount: number; // Unread messages for assigned operator
  sharedSecret?: string; // Encrypted shared secret for E2EE (encrypted with site key)
  createdAt: Date;
  updatedAt: Date;
}

export interface Message {
  _id: string;
  conversationId: ConversationId;
  senderType: SenderType;
  senderId?: string; // OperatorId or VisitorId
  content: string; // Plaintext (for system messages) or encrypted ciphertext
  encrypted: boolean; // Whether content is encrypted
  iv?: string; // Initialization vector for AES-GCM
  keyId?: string; // Which key was used for encryption
  read: boolean;
  aiConfidence?: number; // If AI-generated, confidence score
  requiresHuman?: boolean; // AI flag for escalation
  createdAt: Date;
}

export interface Operator {
  _id: string;
  siteId: SiteId;
  name: string;
  email: string;
  role: OperatorRole;
  passwordHash: string;
  publicKey?: string; // X25519 public key for E2EE
  online: boolean;
  lastSeenAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface EncryptedMessagePayload {
  ciphertext: string; // Base64 encoded
  iv: string; // Base64 encoded
  keyId: string; // Identifier for the key used
  senderKeyId?: string; // Sender's key identifier
}

export interface AIResponse {
  confidence: number; // 0-1
  reply: string;
  requiresHuman: boolean;
  reasoning?: string;
}

export interface SocketEvent {
  type: string;
  payload: unknown;
  timestamp: number;
}

// Socket.IO event types
export interface SocketEvents {
  // Visitor events
  'visitor:init': { widgetKey: string; sessionId?: string; publicKey?: string };
  'visitor:init:response': { visitorId: string; conversationId?: string; siteId: string };
  'conversation:start': { visitorId: string };
  'conversation:start:response': { conversationId: string };
  'message:send': { conversationId: string; message: EncryptedMessagePayload | { content: string } };
  'message:receive': { message: Message };
  'visitor:typing': { conversationId: string; typing: boolean };
  'operator:typing': { conversationId: string; operatorId: string; typing: boolean };
  'conversation:close': { conversationId: string };
  
  // Operator events
  'operator:connect': { token: string };
  'operator:assign': { conversationId: string; operatorId: string };
  'operator:unassign': { conversationId: string };
  'operator:online': { operatorId: string; online: boolean };
  
  // AI events
  'ai:reply': { conversationId: string; response: AIResponse };
  'ai:suggest': { conversationId: string; suggestions: string[] };
  
  // System events
  'error': { message: string; code?: string };
  'ack': { messageId: string; received: boolean };
}





