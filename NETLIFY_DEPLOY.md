# Netlify Deployment Guide

This guide will help you deploy ChatLive to Netlify.

## ⚠️ Important: Socket.IO Limitation

**Netlify uses serverless functions which don't support persistent WebSocket connections.** The current Socket.IO implementation requires a persistent HTTP server, which won't work on Netlify's serverless architecture.

### Solutions:

1. **Use Netlify Edge Functions** (Recommended for future)
   - Migrate Socket.IO to use Edge Functions or a different real-time solution
   - Consider using Server-Sent Events (SSE) or polling as an alternative

2. **Use a separate WebSocket service** (Quick fix)
   - Deploy Socket.IO server separately (e.g., Railway, Render, Fly.io)
   - Update `NEXT_PUBLIC_SOCKET_URL` to point to the external service

3. **Use Netlify's WebSocket support** (Beta)
   - Netlify is working on WebSocket support - monitor their updates

For now, **the Next.js app will deploy successfully, but Socket.IO real-time features won't work** until you implement one of the above solutions.

## Prerequisites

1. A Netlify account ([sign up here](https://app.netlify.com/signup))
2. MongoDB Atlas database (or your MongoDB connection string)
3. All required environment variables (see below)

## Deployment Steps

### Option 1: Deploy via Netlify UI (Recommended)

1. **Connect your repository**
   - Go to [Netlify Dashboard](https://app.netlify.com)
   - Click "Add new site" → "Import an existing project"
   - Connect your Git provider (GitHub, GitLab, Bitbucket)
   - Select your ChatLive repository

2. **Configure build settings**
   - Netlify should auto-detect these from `netlify.toml`:
     - **Base directory:** `.` (root)
     - **Build command:** `npm ci && npm run build`
     - **Publish directory:** `apps/web/.next`

3. **Set environment variables**
   - Go to Site settings → Environment variables
   - Add all variables from the list below

4. **Deploy**
   - Click "Deploy site"
   - Wait for build to complete

### Option 2: Deploy via Netlify CLI

1. **Install Netlify CLI**
   ```bash
   npm install -g netlify-cli
   ```

2. **Login to Netlify**
   ```bash
   netlify login
   ```

3. **Initialize site**
   ```bash
   netlify init
   ```
   - Follow the prompts to create/link a site

4. **Set environment variables**
   ```bash
   netlify env:set MONGODB_URI "your-mongodb-uri"
   netlify env:set JWT_SECRET "your-jwt-secret"
   # ... (repeat for all variables)
   ```
   
   Or use the Netlify UI to set them all at once.

5. **Deploy**
   ```bash
   netlify deploy --prod
   ```

## Required Environment Variables

Set these in Netlify Dashboard → Site settings → Environment variables:

### Database
```
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/chatlive?retryWrites=true&w=majority
```

### Authentication
```
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_EXPIRES_IN=7d
```

### API Security
```
API_KEY_SALT=your-api-key-salt-for-hashing
ENCRYPTION_KEY=32-byte-hex-key-for-server-side-encryption
```

### Widget Configuration
```
WIDGET_DOMAIN=https://your-site.netlify.app
NEXT_PUBLIC_WIDGET_URL=https://your-site.netlify.app/widget.js
```

### Application URLs
```
NEXT_PUBLIC_APP_URL=https://your-site.netlify.app
NEXT_PUBLIC_SOCKET_URL=https://your-socket-server.com
```

**Note:** Update `NEXT_PUBLIC_SOCKET_URL` to your external Socket.IO server if using solution #2 above.

### AI Configuration
```
AI_API_KEY=sk-your-openai-api-key
AI_API_URL=https://api.openai.com/v1
AI_MODEL=gpt-4-turbo-preview
AI_MAX_TOKENS=500
AI_TEMPERATURE=0.7
```

### Rate Limiting
```
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=100
```

### Environment
```
NODE_ENV=production
```

## Post-Deployment

### 1. Run Database Migrations

After deployment, you need to run migrations. You have two options:

**Option A: Run migrations locally pointing to production DB**
```bash
# Set MONGODB_URI to your production database
export MONGODB_URI="your-production-mongodb-uri"
npm run migrate
```

**Option B: Use Netlify Functions (create a migration function)**
Create a one-time migration function that you can invoke via Netlify Functions.

### 2. Update Widget Domain

After deployment, update your widget domain in the Netlify environment variables:
- `WIDGET_DOMAIN` should be your Netlify URL
- `NEXT_PUBLIC_WIDGET_URL` should be `https://your-site.netlify.app/widget.js`

### 3. Test the Deployment

1. Visit your Netlify URL
2. Test the widget: `https://your-site.netlify.app/widget.js`
3. Verify API endpoints are working
4. **Note:** Socket.IO won't work until you implement a solution (see above)

## Custom Domain Setup

1. Go to Site settings → Domain management
2. Add your custom domain
3. Follow Netlify's DNS instructions
4. Update environment variables with your custom domain:
   - `WIDGET_DOMAIN`
   - `NEXT_PUBLIC_WIDGET_URL`
   - `NEXT_PUBLIC_APP_URL`

## Troubleshooting

### Build Fails

1. **Check build logs** in Netlify Dashboard
2. **Verify Node version** - Netlify uses Node 18 (configured in netlify.toml)
3. **Check environment variables** - Ensure all required vars are set
4. **Verify dependencies** - Ensure `package.json` has all dependencies

### Widget Not Loading

1. **Check CORS headers** - Widget.js should have CORS enabled (configured in netlify.toml)
2. **Verify widget URL** - Check `NEXT_PUBLIC_WIDGET_URL` matches your Netlify URL
3. **Check browser console** - Look for CORS or loading errors

### Database Connection Issues

1. **Verify MongoDB URI** - Check it's correct in environment variables
2. **Check MongoDB Atlas IP whitelist** - Add Netlify's IP ranges or allow all (0.0.0.0/0)
3. **Verify network access** - Ensure MongoDB Atlas allows connections

### Socket.IO Not Working

This is expected - see "Socket.IO Limitation" section above. You need to:
- Deploy Socket.IO server separately, OR
- Migrate to a serverless-compatible real-time solution

## Monitoring

- **Build logs:** Available in Netlify Dashboard → Deploys
- **Function logs:** Available in Netlify Dashboard → Functions
- **Analytics:** Enable Netlify Analytics in site settings

## Additional Resources

- [Netlify Next.js Plugin Docs](https://github.com/netlify/netlify-plugin-nextjs)
- [Netlify Environment Variables](https://docs.netlify.com/environment-variables/overview/)
- [Netlify Build Configuration](https://docs.netlify.com/configure-builds/file-based-configuration/)

