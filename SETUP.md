# 🚀 Flash-Code Complete Setup Guide

Welcome! This guide will help you get Flash-Code running locally and ready for deployment with multiplayer support.

## ⚡ Quick Start (10 Minutes)

### For Windows Users:
```batch
setup.bat
```

### For Mac/Linux Users:
```bash
chmod +x setup.sh
./setup.sh
```

### Manual Setup:

```bash
# 1. Install dependencies
npm install

# 2. Set up database (choose one option below)
npx create-db
# OR manually set DATABASE_URL in .env

# 3. Initialize database
npx prisma migrate deploy
npm run seed

# 4. Build
npm run build

# 5. Start development
npm run dev
```

Then open **http://localhost:3000** in your browser! 🎉

---

## 🗄️ Database Setup (Choose One)

### Option 1: Prisma Postgres (EASIEST) ⭐

```bash
npx create-db
```

✅ One command  
✅ Free  
✅ Automatically adds DATABASE_URL to .env  
✅ No configuration needed  

**Best for:** Getting started quickly

---

### Option 2: Vercel Postgres (FREE)

1. Go to [vercel.com](https://vercel.com)
2. Create account (free)
3. Go to Databases → Create PostgreSQL
4. Copy connection string
5. Add to `.env`

```env
DATABASE_URL="your-vercel-connection-string"
```

**Best for:** Deploying to Vercel later

---

### Option 3: Neon (FREE PostgreSQL)

1. Sign up at [neon.tech](https://neon.tech)
2. Create new project
3. Copy connection string
4. Add to `.env`

```env
DATABASE_URL="postgresql://user:password@host/database"
```

**Best for:** Simple PostgreSQL hosting

---

### Option 4: Local PostgreSQL

```bash
# Install PostgreSQL (homebrew on Mac)
brew install postgresql@15

# Start PostgreSQL
brew services start postgresql@15

# Create database
createdb flashcode

# Add to .env
DATABASE_URL="postgresql://postgres:password@localhost:5432/flashcode"
```

**Best for:** Offline development

---

## 📋 Environment Variables

Create `.env.local` or `.env`:

```env
# DATABASE_URL (REQUIRED for production)
DATABASE_URL="postgresql://user:password@host:5432/database"

# Socket.IO URL (optional - for real-time multiplayer)
NEXT_PUBLIC_SOCKET_URL="http://localhost:3000"

# Application URL (optional)
NEXT_PUBLIC_APP_URL="http://localhost:3000"

# Node environment
NODE_ENV="development"
```

See `.env.example` for all available options.

---

## 🎮 Testing Multiplayer Locally

1. Run dev server:
   ```bash
   npm run dev
   ```

2. Open http://localhost:3000 in **two browser windows** (or two browsers)

3. In Window 1:
   - Click "Multiplayer Battle"
   - Click "Create Room"
   - Enter your name
   - Copy the room code

4. In Window 2:
   - Click "Multiplayer Battle"
   - Click "Join Room"
   - Paste the room code
   - Same player name or different name

5. Both players see the same flashcards
6. Play together! Scores sync in real-time ✨

---

## 🗄️ Database Commands

```bash
# Run migrations (creates tables)
npx prisma migrate dev --name init

# Push schema without creating migrations
npx prisma db push

# Deploy migrations to production
npx prisma migrate deploy

# Seed database with flashcards
npm run seed

# Open database GUI
npm run db:studio
# Opens http://localhost:5555

# Check migration status
npx prisma migrate status

# Reset database (⚠️ deletes all data!)
npx prisma migrate reset

# View database schema
npx prisma schema
```

---

## 📦 Project Scripts

```bash
# Development
npm run dev          # Start dev server (http://localhost:3000)
npm run build        # Build for production
npm run start        # Start production server
npm run lint         # Check code quality

# Database
npm run seed         # Populate with flashcards
npm run db:push      # Push schema to database
npm run db:migrate   # Create migrations
npm run db:studio    # Open database GUI (http://localhost:5555)

# Setup
./setup.sh          # Auto setup (Mac/Linux)
setup.bat           # Auto setup (Windows)
```

---

## 🚀 Deployment (Choose Platform)

### Deploy to Vercel (EASIEST - Recommended)

1. Push code to GitHub:
   ```bash
   git add .
   git commit -m "Ready for deployment"
   git push origin main
   ```

2. Go to [vercel.com](https://vercel.com)

3. Click "New Project"

4. Select your GitHub repo

5. Add Environment Variables:
   - `DATABASE_URL`: Your PostgreSQL connection string (from Vercel Postgres or Neon)

6. Click "Deploy" and wait for green checkmark ✅

**Your app is live!** Share the Vercel URL with friends

---

### Deploy to Railway

1. Sign up at [railway.app](https://railway.app)

2. Create new project

3. Add PostgreSQL database

4. Push code (Railway auto-deploys from GitHub)

5. Add environment variables in Railway Dashboard

---

### Deploy to AWS Amplify

1. Install Amplify CLI:
   ```bash
   npm install -g @aws-amplify/cli
   ```

2. Initialize:
   ```bash
   amplify init
   amplify hosting add
   amplify publish
   ```

---

## ✅ Pre-Deployment Checklist

- [ ] `.env` file created with `DATABASE_URL`
- [ ] Database migrations run: `npx prisma migrate deploy`
- [ ] Database seeded: `npm run seed`
- [ ] App builds: `npm run build`
- [ ] No errors: `npm run lint`
- [ ] `.env` added to `.gitignore` (don't commit secrets!)
- [ ] Tested multiplayer locally (2 browser windows)

---

## 🎯 What's Included

### ✅ Already Set Up
- PostgreSQL database integration (Prisma ORM)
- 10 sample flashcards (React, Next.js, TypeScript, Database)
- Multiplayer room system
- Real-time score tracking
- Glassmorphism UI
- Dark theme design

### 📦 Dependencies
- **Next.js 14**: Full-stack React framework
- **Prisma**: Database ORM
- **Socket.IO**: Real-time multiplayer
- **Tailwind CSS**: Styling
- **Framer Motion**: Animations
- **TypeScript**: Type safety

### 🔧 Database Models
- `FlashCard`: Quiz questions
- `GameRoom`: Multiplayer sessions
- `Player`: Players with scores
- `User`: Future authentication
- `GameSession`: Game history

---

## 🎮 Feature Overview

| Feature | Status | Notes |
|---------|--------|-------|
| Single Player Mode | ✅ Working | Play solo quizzes |
| Multiplayer Rooms | ✅ Working | Create/join with codes |
| Real-time Scores | ✅ Working | Socket.IO sync |
| Database Persistence | ✅ Working | PostgreSQL |
| Flashcard Categories | ✅ Working | React, Next.js, TypeScript, Database |
| User Authentication | 🔜 Coming Soon | Optional signup |
| Leaderboards | 🔜 Coming Soon | Global rankings |
| Custom Decks | 🔜 Coming Soon | User-created flashcards |
| Mobile App | 🔜 Coming Soon | React Native version |

---

## 🐛 Troubleshooting

### "DATABASE_URL not set"
❌ Problem: Can't connect to database  
✅ Solution: Run `npx create-db` OR manually set DATABASE_URL in `.env`

### "Migration failed"
❌ Problem: Can't create database tables  
✅ Solution: Try `npx prisma migrate reset` (deletes data) or `npx prisma db push`

### "Port 3000 already in use"
❌ Problem: Another app using port 3000  
✅ Solution: `npm run dev -- -p 3001` (use different port)

### "Socket.IO not connecting in production"
❌ Problem: Can't sync multiplayer  
✅ Solution: Add `NEXT_PUBLIC_SOCKET_URL` environment variable

### "Flashcards not showing"
❌ Problem: Database empty  
✅ Solution: Run `npm run seed` to populate database

---

## 📚 Learning Resources

- **Next.js**: https://nextjs.org/learn
- **Prisma**: https://prisma.io/docs/getting-started
- **PostgreSQL**: https://postgresql.org/docs
- **Socket.IO**: https://socket.io/docs
- **Tailwind CSS**: https://tailwindcss.com/docs

---

## 💬 Getting Help

1. Check this guide (you're reading it!)
2. See DEPLOYMENT.md for hosting info
3. See DATABASE.md for database issues
4. See MULTIPLAYER.md for game features
5. Check troubleshooting section above

---

## 🎉 Next Steps

1. ✅ Set up database (choose one option)
2. ✅ Run `npm run dev`
3. ✅ Open http://localhost:3000
4. ✅ Create a multiplayer room
5. ✅ Invite friends with room code
6. ✅ Deploy to Vercel!

---

**Happy learning! Good luck with Flash-Code! 🚀**
