# ChatLive Setup Guide

## Prerequisites

- Node.js 18+ 
- MongoDB Atlas account (or local MongoDB)
- OpenAI API key (optional, for AI features)

## Installation

1. **Install dependencies:**
```bash
npm install
```

2. **Set up environment variables:**
```bash
cp .env.example .env
# Edit .env with your configuration
```

3. **Run database migrations:**
```bash
npm run migrate
```

4. **Start development server:**
```bash
npm run dev
```

## Environment Variables

See `.env.example` for all required variables:

- `MONGODB_URI` - MongoDB Atlas connection string
- `JWT_SECRET` - Secret for JWT token signing
- `AI_API_KEY` - OpenAI API key (optional)
- `NEXT_PUBLIC_WIDGET_URL` - Public URL for widget script

## Creating Your First Site

1. **Create an admin operator:**
   - Use MongoDB shell or Compass to create an operator:
   ```javascript
   db.operators.insertOne({
     siteId: "your-site-id",
     name: "Admin",
     email: "admin@example.com",
     passwordHash: "$2a$10$...", // Use bcrypt to hash password
     role: "admin",
     online: false,
     lastSeenAt: new Date(),
     createdAt: new Date(),
     updatedAt: new Date()
   })
   ```

2. **Login via API:**
   ```bash
   curl -X POST http://localhost:3000/api/auth/login \
     -H "Content-Type: application/json" \
     -d '{"email":"admin@example.com","password":"your-password"}'
   ```

3. **Create a site:**
   ```bash
   curl -X POST http://localhost:3000/api/sites \
     -H "Authorization: Bearer YOUR_JWT_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{
       "name": "My Website",
       "allowedDomains": ["example.com"],
       "settings": {
         "themeColor": "#007bff",
         "welcomeMessage": "Hello! How can we help?"
       }
     }'
   ```

4. **Embed widget:**
   ```html
   <script 
     src="http://localhost:3000/widget.js"
     data-widget-key="YOUR_WIDGET_KEY">
   </script>
   ```

## Building for Production

1. **Build widget:**
```bash
cd apps/widget
npm run build
```

2. **Build Next.js app:**
```bash
cd apps/web
npm run build
```

3. **Start production server:**
```bash
cd apps/web
node server.js
```

## Architecture Notes

- **Multi-tenant:** All data is scoped by `siteId`
- **E2EE:** Messages can be encrypted end-to-end (client-side only)
- **AI Support:** Auto-reply when operators are offline
- **Real-time:** Socket.IO for instant messaging
- **Serverless-ready:** MongoDB Atlas connection pooling

## Troubleshooting

### Socket.IO not connecting
- Ensure you're using the custom server (`server.js`) in production
- Check CORS settings in `next.config.js`

### MongoDB connection issues
- Verify `MONGODB_URI` is correct
- Check IP whitelist in MongoDB Atlas

### Widget not loading
- Verify `data-widget-key` attribute is set
- Check browser console for errors
- Ensure domain is in `allowedDomains` for the site

## Next Steps

- [ ] Set up SSL/TLS certificates
- [ ] Configure rate limiting (Redis recommended for production)
- [ ] Set up monitoring and logging
- [ ] Implement file upload support
- [ ] Add analytics dashboard
- [ ] Set up CI/CD pipeline





