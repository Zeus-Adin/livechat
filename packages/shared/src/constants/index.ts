/**
 * Shared constants for ChatLive platform
 */

export const SOCKET_EVENTS = {
  // Visitor
  VISITOR_INIT: 'visitor:init',
  VISITOR_INIT_RESPONSE: 'visitor:init:response',
  CONVERSATION_START: 'conversation:start',
  CONVERSATION_START_RESPONSE: 'conversation:start:response',
  MESSAGE_SEND: 'message:send',
  MESSAGE_RECEIVE: 'message:receive',
  VISITOR_TYPING: 'visitor:typing',
  OPERATOR_TYPING: 'operator:typing',
  CONVERSATION_CLOSE: 'conversation:close',
  
  // Operator
  OPERATOR_CONNECT: 'operator:connect',
  OPERATOR_ASSIGN: 'operator:assign',
  OPERATOR_UNASSIGN: 'operator:unassign',
  OPERATOR_ONLINE: 'operator:online',
  
  // AI
  AI_REPLY: 'ai:reply',
  AI_SUGGEST: 'ai:suggest',
  
  // System
  ERROR: 'error',
  ACK: 'ack',
} as const;

export const RATE_LIMITS = {
  MESSAGE_SEND: { window: 60000, max: 20 }, // 20 messages per minute
  WIDGET_INIT: { window: 60000, max: 10 }, // 10 init requests per minute
  API_REQUEST: { window: 60000, max: 100 }, // 100 API requests per minute
} as const;

export const AI_CONFIG = {
  DEFAULT_MODEL: 'gpt-4-turbo-preview',
  DEFAULT_TEMPERATURE: 0.7,
  DEFAULT_MAX_TOKENS: 500,
  MIN_CONFIDENCE: 0.7, // Minimum confidence for auto-reply
  ESCALATION_THRESHOLD: 0.5, // Below this, escalate to human
} as const;

export const ENCRYPTION = {
  ALGORITHM: 'AES-GCM',
  KEY_LENGTH: 256,
  IV_LENGTH: 12, // 96 bits for GCM
  KEY_EXCHANGE_ALGORITHM: 'X25519',
} as const;

export const CONVERSATION_STATUS = {
  OPEN: 'open',
  CLOSED: 'closed',
  WAITING: 'waiting',
} as const;

export const SENDER_TYPE = {
  VISITOR: 'visitor',
  OPERATOR: 'operator',
  SYSTEM: 'system',
  AI: 'ai',
} as const;





