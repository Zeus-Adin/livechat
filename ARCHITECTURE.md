# ChatLive Architecture

## Overview

ChatLive is a production-ready, multi-tenant live chat platform built with:
- **Next.js 14** (App Router) for the backend API
- **MongoDB Atlas** for data storage
- **Socket.IO** for real-time messaging
- **Web Crypto API** for end-to-end encryption
- **OpenAI** for AI support agents

## System Architecture

```
┌─────────────────┐
│   Website       │
│  (Any Domain)   │
└────────┬────────┘
         │
         │ Widget Script
         ▼
┌─────────────────┐
│  ChatLive Widget │  ◄─── E2EE Encryption
│  (Embedded)      │
└────────┬────────┘
         │
         │ WebSocket + REST API
         ▼
┌─────────────────────────────────┐
│     Next.js App Router          │
│  ┌──────────┐  ┌─────────────┐ │
│  │ REST API │  │ Socket.IO    │ │
│  │ Routes   │  │ Server       │ │
│  └──────────┘  └─────────────┘ │
│  ┌──────────┐  ┌─────────────┐ │
│  │ Auth     │  │ AI Service  │ │
│  │ (JWT)    │  │ (OpenAI)    │ │
│  └──────────┘  └─────────────┘ │
└────────┬────────────────────────┘
         │
         │ Mongoose
         ▼
┌─────────────────┐
│  MongoDB Atlas  │
│  (Serverless)   │
└─────────────────┘
```

## Multi-Tenant Design

All data is scoped by `siteId`:

- **Sites** - Top-level tenant
- **Visitors** - Belong to a site
- **Conversations** - Belong to a site + visitor
- **Messages** - Belong to a conversation
- **Operators** - Belong to a site

## Data Flow

### Visitor Flow

1. Widget loads on website
2. Widget generates X25519 key pair
3. Widget connects to Socket.IO with `widgetKey`
4. Server validates `widgetKey` and domain
5. Server creates/finds visitor
6. Visitor can start conversation
7. Messages encrypted client-side (if E2EE enabled)
8. Messages sent via Socket.IO
9. Server stores encrypted messages
10. Operators receive messages in real-time

### Operator Flow

1. Operator logs in via REST API
2. Receives JWT token
3. Connects to Socket.IO with token
4. Joins site room and assigned conversations
5. Receives real-time messages
6. Can decrypt messages if E2EE enabled
7. Sends replies (encrypted if E2EE)
8. AI can auto-reply when offline

## Security

### Authentication

- **Widgets**: Authenticated via `widgetKey` + domain validation
- **Operators**: JWT tokens with expiration
- **API Keys**: Hashed with bcrypt

### Encryption

- **E2EE**: X25519 key exchange + AES-GCM encryption
- **Server-side**: Never sees plaintext (if E2EE enabled)
- **Key Storage**: Public keys stored, private keys never leave client

### Rate Limiting

- In-memory rate limiter (development)
- Redis recommended for production
- Limits on:
  - Message sending (20/min)
  - Widget initialization (10/min)
  - API requests (100/min)

## Real-Time Architecture

### Socket.IO Rooms

- `site:{siteId}` - All visitors and operators for a site
- `visitor:{visitorId}` - Specific visitor
- `operator:{operatorId}` - Specific operator
- `conversation:{conversationId}` - All participants in a conversation

### Events

**Visitor Events:**
- `visitor:init` - Initialize visitor session
- `conversation:start` - Start new conversation
- `message:send` - Send message
- `visitor:typing` - Typing indicator

**Operator Events:**
- `operator:connect` - Connect operator
- `operator:assign` - Assign conversation
- `message:send` - Send message
- `operator:typing` - Typing indicator

**System Events:**
- `message:receive` - New message received
- `conversation:close` - Conversation closed
- `error` - Error occurred
- `ack` - Message acknowledgment

## AI Integration

### Auto-Reply

- Triggers when:
  - Operators are offline
  - Site has `aiAutoReply` enabled
  - AI confidence >= threshold

### Reply Suggestions

- Operators can request suggestions
- AI analyzes conversation context
- Returns 3-5 suggested replies

### Escalation

- AI flags conversations requiring human
- Low confidence triggers escalation
- Operators notified of escalated chats

## Database Schema

### Indexes

**Sites:**
- `widgetKey` (unique)
- `createdAt`

**Visitors:**
- `siteId + sessionId` (unique compound)
- `siteId + createdAt`

**Conversations:**
- `siteId + status + lastMessageAt` (compound)
- `assignedOperatorId + status`
- `visitorId + status`

**Messages:**
- `conversationId + createdAt` (compound)
- `conversationId + read`

**Operators:**
- `siteId + email` (unique compound)
- `siteId + online`
- `online + lastSeenAt`

## Scalability

### Serverless-Ready

- Stateless backend
- MongoDB connection pooling
- Socket.IO with Redis adapter (recommended)
- Horizontal scaling support

### Performance Optimizations

- Database indexes on all query fields
- Message pagination
- Connection pooling
- Efficient room management

## Deployment

### Development

```bash
npm run dev
```

### Production

1. Build widget: `cd apps/widget && npm run build`
2. Build Next.js: `cd apps/web && npm run build`
3. Start server: `node apps/web/server.js`

### Environment

- Vercel (with custom server)
- AWS Lambda + API Gateway
- Docker container
- Traditional Node.js hosting

## Future Enhancements

- [ ] Redis for rate limiting and Socket.IO scaling
- [ ] File upload support (encrypted)
- [ ] CRM integrations (Salesforce, HubSpot)
- [ ] Analytics dashboard
- [ ] Mobile SDK (React Native)
- [ ] Voice/video chat
- [ ] Screen sharing
- [ ] Message reactions
- [ ] Rich media messages





