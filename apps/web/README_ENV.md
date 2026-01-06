# Environment Variables Setup

Next.js requires environment variables to be in the `apps/web/` directory.

## Quick Setup

1. Create a `.env.local` file in `apps/web/` directory with:

```env
MONGODB_URI=mongodb://localhost:27017/
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_EXPIRES_IN=7d
NEXT_PUBLIC_WIDGET_URL=http://localhost:3000/widget.js
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

2. **Restart your Next.js dev server** after creating/updating the `.env.local` file.

3. Make sure MongoDB is running on `localhost:27017`

## Why `.env.local`?

- Next.js automatically loads `.env.local` files
- `.local` suffix means it won't be committed to git (already in .gitignore)
- Environment variables are loaded at build/start time

## Troubleshooting

If you still get the error:
1. Stop the dev server (Ctrl+C)
2. Delete `.next` folder: `rm -rf .next` (or delete it manually)
3. Restart: `npm run dev`





