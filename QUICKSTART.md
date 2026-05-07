# Quick Reference Guide

## 🎯 One-Minute Setup

```bash
# Install & setup
npm install
npx create-db          # Creates free database + adds DATABASE_URL
npx prisma migrate deploy
npm run seed

# Run
npm run dev
# Open http://localhost:3000
```

## 🚀 One-Click Deploy

1. Push to GitHub
2. Go to vercel.com → "New Project"
3. Select your repo
4. Add DATABASE_URL environment variable
5. Click "Deploy"

Done! 🎉

## 📚 Key Files

| File | Purpose |
|------|---------|
| `.env.example` | Environment variables template |
| `DATABASE.md` | Database setup guide |
| `DEPLOYMENT.md` | Hosting & deployment guide |
| `SETUP.md` | Complete setup instructions |
| `MULTIPLAYER.md` | Multiplayer features guide |

## 🎮 Multiplayer Testing

**Window 1:**
- Multiplayer Battle → Create Room → Copy Code

**Window 2:**
- Multiplayer Battle → Join Room → Paste Code

Both windows now sync in real-time! ✨

## 🗄️ Database Quick Setup

### Free Options:
```bash
# Option 1: Prisma (EASIEST)
npx create-db

# Option 2: Vercel Postgres
# Go to vercel.com → Databases → Create

# Option 3: Neon
# Go to neon.tech → Create project
```

## 🔧 Common Commands

```bash
npm run dev          # Start dev server
npm run build        # Build for production
npm run seed         # Add flashcards to database
npm run db:studio    # View database (http://localhost:5555)
npm run db:migrate   # Create migrations
```

## 🐛 Quick Fixes

| Issue | Fix |
|-------|-----|
| Database error | `npx create-db` |
| Migration error | `npx prisma migrate reset` |
| Port in use | `npm run dev -- -p 3001` |
| App not building | `npm install && npm run build` |
| Flashcards missing | `npm run seed` |

## 📱 Test on Phone

When running locally:
```bash
# 1. Get your computer's IP
ipconfig                 # Windows
ifconfig                 # Mac/Linux

# 2. On your phone, visit:
http://YOUR_IP:3000
```

## 📖 More Info

- **Setup**: See SETUP.md
- **Deploy**: See DEPLOYMENT.md  
- **Database**: See DATABASE.md
- **Multiplayer**: See MULTIPLAYER.md

---

**Status: Production Ready! 🚀**
