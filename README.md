# ChatLive - Production-Ready Live Chat Widget Platform

A scalable, serverless, end-to-end encrypted live chat system built with Next.js App Router, MongoDB Atlas, and AI support agents.

## Features

- 🔐 **End-to-End Encryption** - Signal-style encryption (X25519 + AES-GCM)
- 🤖 **AI Support Agents** - Auto-reply, suggestions, and escalation
- 🌐 **Multi-Tenant** - Support for multiple sites with isolated data
- ⚡ **Serverless** - Next.js App Router + MongoDB Atlas
- 🔌 **Embeddable Widget** - Single script tag integration
- 📊 **Real-Time** - Socket.IO with room-based messaging
- 🔄 **Database Migrations** - Versioned, idempotent migrations

## Architecture

```
/apps
  /web          - Next.js App Router (API routes + admin)
  /widget       - Embeddable chat widget (E2EE-enabled)

/packages
  /db           - MongoDB models & migrations
  /shared       - Shared types & constants
```

## Quick Start

1. Install dependencies:
```bash
npm install
```

2. Set up environment variables (see `.env.example`)

3. Run migrations:
```bash
npm run migrate
```

4. Start development:
```bash
npm run dev
```

5. Embed widget:
```html
<script 
  src="http://localhost:3000/widget.js"
  data-widget-key="YOUR_WIDGET_KEY">
</script>
```

## Tech Stack

- **Next.js 14+** (App Router)
- **TypeScript** (strict mode)
- **MongoDB Atlas** (serverless-friendly)
- **Socket.IO** (real-time)
- **Web Crypto API** (E2EE)
- **OpenAI SDK** (AI agents)

## Security

- Widget requests validated by domain + widgetKey
- JWT authentication for operators
- Rate limiting on all endpoints
- Input sanitization
- E2EE - server never sees plaintext messages

## License

MIT





