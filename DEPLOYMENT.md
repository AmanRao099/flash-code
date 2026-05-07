# Flash-Code Deployment & Hosting Guide

Complete guide to host Flash-Code for multiplayer usage.

## 🚀 Quick Start (5 Minutes)

### Step 1: Set Up Database

Choose ONE of these options:

#### **Option A: Vercel Postgres (EASIEST - Recommended)** ⭐
```bash
# 1. Create Vercel account (free at vercel.com)
# 2. Create Postgres database in Vercel Dashboard
# 3. Copy DATABASE_URL from Vercel
# 4. Add to your .env file
```

#### **Option B: Prisma Cloud (Free)**
```bash
npx create-db
# Automatically sets DATABASE_URL in .env
```

#### **Option C: Neon (Free PostgreSQL)**
1. Sign up at [neon.tech](https://neon.tech)
2. Create new project
3. Copy connection string
4. Add to `.env`

#### **Option D: Railway (Free Tier)**
1. Deploy at [railway.app](https://railway.app)
2. Add PostgreSQL database
3. Copy DATABASE_URL

### Step 2: Initialize Database

```bash
# Create tables in database
npx prisma migrate deploy

# Seed with flashcard data
npm run seed

# Verify (optional - opens database GUI)
npm run db:studio
```

### Step 3: Deploy to Vercel (Free)

```bash
# 1. Push code to GitHub
git init
git add .
git commit -m "Initial commit"
git push origin main

# 2. Go to vercel.com
# 3. Click "New Project"
# 4. Select your GitHub repo
# 5. Add DATABASE_URL environment variable
# 6. Click "Deploy"
```

Done! Your app is live at `https://your-app.vercel.app` 🎉

---

## 📊 Environment Variables

Create `.env.local` (or `.env` for development):

```env
# Database Connection (REQUIRED)
DATABASE_URL="your_database_connection_string"

# Optional: Socket.IO URL (for real-time multiplayer)
NEXT_PUBLIC_SOCKET_URL="https://your-app.vercel.app"

# Optional: Application URL
NEXT_PUBLIC_APP_URL="https://your-app.vercel.app"

# Node Environment
NODE_ENV="production"
```

## 🗺️ Architecture for Multiplayer

```
┌─────────────┐
│ Browser 1   │
└──────┬──────┘
       │
       │ Socket.IO (Real-time)
       │
    ┌──┴──────────────────────┐
    │                         │
┌───▼────────┐         ┌──────▼──┐
│  Vercel    │         │  Browser 2
│  Next.js   │         └─────────┘
│  Server    │
└──────┬─────┘
       │
       │ Prisma ORM
       │
    ┌──▼────────────────────────┐
    │  PostgreSQL Database       │
    │  - Rooms                   │
    │  - Players                 │
    │  - Flashcards              │
    │  - Game History            │
    └────────────────────────────┘
```

## 🎮 Real-Time Features

### Socket.IO Events

The app uses Socket.IO for real-time multiplayer sync:

**Client → Server:**
- `join_room` - Player joins a game room
- `card_flipped` - Player answers a card
- `next_card` - Move to next flashcard
- `game_finished` - Game completed
- `leave_room` - Player leaves room

**Server → Client:**
- `player_joined` - New player in room
- `score_updated` - Player score changed
- `card_changed` - New card for everyone
- `game_completed` - Results screen
- `player_left` - Player left room

## 📝 Database Schema

After running migrations, your database includes:

```
FlashCard (Questions & Answers)
├── id
├── question
├── answer
├── category
├── difficulty
└── timestamps

GameRoom (Multiplayer Sessions)
├── id
├── name
├── category
├── players (relation)
├── gameStatus
└── timestamps

Player (Players in Rooms)
├── id
├── name
├── score
├── room (relation)
└── timestamps

User (Future - Authentication)
├── id
├── email
├── name
└── stats
```

## 🔧 Commands

```bash
# Development
npm run dev           # Start dev server (http://localhost:3000)

# Database
npm run db:push      # Push schema to database
npm run db:migrate   # Create migrations
npm run seed         # Populate with flashcards
npm run db:studio    # Open database GUI

# Production
npm run build        # Build for production
npm run start        # Start production server
npm run lint         # Check code quality
```

## 📤 Deployment Options

### Option 1: Vercel (Recommended) ⭐

**Pros:**
- ✅ Easiest setup
- ✅ Free tier available
- ✅ Automatic deployments from Git
- ✅ Built for Next.js
- ✅ Postgres database included

**Setup:**
1. Push code to GitHub
2. Log in to vercel.com
3. Click "New Project"
4. Select your repo
5. Add DATABASE_URL
6. Deploy

**Cost:** Free tier covers typical usage

---

### Option 2: Railway.app

**Pros:**
- ✅ Simple pricing
- ✅ PostgreSQL included
- ✅ Good for full-stack apps

**Setup:**
```bash
# Install Railway CLI
npm install -g @railway/cli

# Deploy
railway init
railway deploy
```

**Cost:** $5/month or pay-as-you-go

---

### Option 3: AWS Amplify

**Pros:**
- ✅ Scalable
- ✅ AWS ecosystem

**Setup:**
```bash
npm install -g @aws-amplify/cli
amplify init
amplify hosting add
amplify publish
```

**Cost:** Free tier, then pay-as-you-go

---

### Option 4: Self-Hosted (Docker)

**Pros:**
- ✅ Full control
- ✅ No vendor lock-in

**Setup:**
```dockerfile
# Dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
```

**Cost:** VPS ($5-10/month) + Database hosting

---

## ✅ Pre-Deployment Checklist

- [ ] Database URL set in environment variables
- [ ] Database migrations run (`npx prisma migrate deploy`)
- [ ] Flashcards seeded (`npm run seed`)
- [ ] App builds without errors (`npm run build`)
- [ ] .env file in .gitignore (don't commit secrets!)
- [ ] NODE_ENV set correctly
- [ ] NEXT_PUBLIC_* variables only contain public data

## 🐛 Troubleshooting

### "Database connection refused"
- Verify DATABASE_URL is correct
- Check database is running
- Firewall might be blocking connection
- Try `npx prisma db execute --stdin < <(echo "SELECT 1")`

### "Prisma migration errors"
- Delete `.prisma/development.db` (SQLite)
- Run `npx prisma migrate resolve --rolled-back`
- Or start fresh: `npx prisma migrate reset`

### "Socket.IO not connecting in production"
- Ensure NEXT_PUBLIC_SOCKET_URL matches your domain
- Check WebSocket isn't blocked by firewall/CDN
- Verify `/api/socket` endpoint is accessible

### "Games not saving to database"
- Check prisma connection is working: `npm run db:studio`
- Verify migrations ran: `npx prisma migrate status`
- Check error logs in production

## 📈 Scaling for More Players

**Current Limits:**
- Works for 100+ concurrent users
- Database supports millions of records

**If you need more:**
1. Upgrade database to managed service (AWS RDS, Vercel Postgres)
2. Add caching layer (Redis)
3. Use CDN for static files (Cloudflare)
4. Horizontal scaling (load balancer + multiple servers)

## 🔐 Security

**In Production:**

✅ Do:
- Use HTTPS only
- Store secrets in environment variables
- Validate all user inputs
- Update dependencies regularly
- Use strong database passwords
- Enable database backups

❌ Don't:
- Commit `.env` files
- Expose DATABASE_URL in frontend code
- Trust user input
- Disable CORS without reason
- Leave default credentials

## 📞 Support & Resources

- **Vercel Docs:** https://vercel.com/docs
- **Next.js Docs:** https://nextjs.org/docs
- **Prisma Docs:** https://prisma.io/docs
- **Socket.IO Docs:** https://socket.io/docs
- **PostgreSQL Docs:** https://postgresql.org/docs

## 🎉 After Deployment

1. Test multiplayer by opening app in 2 browser windows
2. Create a room in one window
3. Join the same room in another window
4. Play together!
5. Check database for saved data: `npm run db:studio`

---

**Congratulations! Your app is now live for multiplayer gaming! 🚀**
