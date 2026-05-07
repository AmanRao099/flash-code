# 🔧 Database Connection Fix

Your app can't connect to the database. Here's the quick fix:

## The Problem
The Prisma local development server (on port 51213) isn't running or isn't accessible.

## The Solution: Choose ONE option

### ✅ Option 1: Use Neon (EASIEST - 2 minutes)

**Best for:** Getting started quickly, no local setup

1. Go to https://console.neon.tech
2. Click "Sign Up" (use email or GitHub)
3. Create new project (give it any name)
4. Copy the connection string (it looks like this):
   ```
   postgresql://neondb_owner:abc123...@ep-xxx.us-east-1.neon.tech/neondb
   ```
5. Open your `.env` file and replace the DATABASE_URL:
   ```
   DATABASE_URL="postgresql://neondb_owner:abc123...@ep-xxx.us-east-1.neon.tech/neondb"
   ```
6. Save the file
7. Run these commands:
   ```bash
   npx prisma migrate deploy
   npm run seed
   npm run dev
   ```
8. Done! Open http://localhost:3000 🎉

---

### ✅ Option 2: Use Vercel Postgres (Also Easy)

1. Go to https://vercel.com/dashboard
2. Go to Storage → Postgres → Create
3. Copy the connection string
4. Paste into `.env` as DATABASE_URL
5. Run the same commands from Option 1

---

### ✅ Option 3: Start Local Prisma Server

If you want to use the local development server:

```bash
npx prisma dev
```

This starts PostgreSQL on localhost:51213. Then:
```bash
npx prisma migrate deploy
npm run seed
npm run dev
```

---

## After You Choose

Run these 3 commands:

```bash
# Initialize database tables
npx prisma migrate deploy

# Add sample flashcards
npm run seed

# Start dev server
npm run dev
```

Then open http://localhost:3000 in your browser.

---

## Need Help?

- **Neon not working?** Check SETUP.md → Database Setup section
- **Still getting errors?** Check TROUBLESHOOTING.md → Database Issues
- **Want to understand this better?** See DATABASE.md

---

**TL;DR:** Go to neon.tech, copy connection string, paste in `.env`, run 3 commands. Done!
