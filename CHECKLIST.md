# 🚀 Pre-Deployment Checklist

Use this checklist to verify your Flash-Code application is ready for production deployment.

## ✅ Local Development Setup

- [ ] **Dependencies Installed**
  ```bash
  npm install
  # Output should show "added X packages"
  ```

- [ ] **Environment Variables Set**
  ```bash
  # .env or .env.local file exists with:
  DATABASE_URL="postgresql://..."
  NEXT_PUBLIC_SOCKET_URL="http://localhost:3000"
  ```

- [ ] **Database Connected**
  ```bash
  npx prisma db pull
  # Should connect successfully without errors
  ```

- [ ] **Database Initialized**
  ```bash
  npx prisma migrate deploy
  # Should show "Database is up to date" or successful migrations
  ```

- [ ] **Sample Data Loaded**
  ```bash
  npm run seed
  # Should show "Seeded successfully"
  ```

## 🔨 Build & Compilation

- [ ] **TypeScript Compiles**
  ```bash
  npx tsc --noEmit
  # Should show "No errors"
  ```

- [ ] **Linting Passes**
  ```bash
  npm run lint
  # Should show "✔ All files pass"
  ```

- [ ] **Production Build Succeeds**
  ```bash
  npm run build
  # Should show:
  # - Route (ssg)       - generated at build time
  # - Route (ssr)       - server-side rendered on demand
  # - ƒ                 - dynamic API routes
  # Exit code: 0
  ```

## 🎮 Functionality Testing

### Single Player
- [ ] **Demo Page Loads**
  - [ ] Single Player button visible
  - [ ] Category cards display correctly
  - [ ] Can select a category

- [ ] **Gameplay Works**
  - [ ] Flashcards appear and flip on click
  - [ ] Progress bar updates
  - [ ] Correct/Wrong buttons work
  - [ ] Completion shows results

### Multiplayer
- [ ] **Room Creation**
  - [ ] Can create a room
  - [ ] Room code displays and is copyable
  - [ ] Room appears in console (no errors)

- [ ] **Room Joining**
  - [ ] Can join with valid room code
  - [ ] Error shown for invalid room code
  - [ ] New player appears in room

- [ ] **Live Gameplay**
  - [ ] Open app in **two browser windows**
  - [ ] Create room in Window 1
  - [ ] Join same room in Window 2
  - [ ] Both see same flashcard
  - [ ] Scores update in real-time
  - [ ] Can flip cards independently
  - [ ] Leaderboard syncs correctly

- [ ] **Game Completion**
  - [ ] Both players see results
  - [ ] Rankings correct
  - [ ] Can return to menu

## 🗄️ Database Checks

- [ ] **Database GUI Opens**
  ```bash
  npm run db:studio
  # Should open at http://localhost:5555
  # Can view tables: FlashCard, GameRoom, Player, etc.
  ```

- [ ] **Data Persists**
  - [ ] Restart dev server
  - [ ] Flashcards still appear (not re-generated)
  - [ ] Rooms from previous session gone (time-based expiration)

- [ ] **No Database Errors**
  ```bash
  # Run multiple games and check for:
  npm run db:studio
  # - FlashCards present
  # - Recent GameRooms
  # - Player records with correct scores
  ```

## 🔒 Security & Environment

- [ ] **Secrets Protected**
  - [ ] `.env` NOT in git (check `.gitignore`)
  - [ ] `.env.local` NOT in git
  - [ ] DATABASE_URL not logged in console

- [ ] **Database URL Valid**
  ```bash
  # Verify connection works
  npx prisma db validate
  # Should show green checkmark
  ```

- [ ] **CORS Configured** (if deploying cross-domain)
  - [ ] Socket.IO CORS settings checked
  - [ ] API endpoints allow correct origins

## 📊 Performance Checks

- [ ] **Page Load Time < 3s**
  - Open DevTools → Network tab
  - Reload page
  - Check Total time

- [ ] **No Console Errors**
  - [ ] Open DevTools → Console
  - [ ] No red error messages
  - [ ] No warnings about undefined variables

- [ ] **No Memory Leaks**
  - [ ] Play 10+ games
  - [ ] Check Network tab doesn't grow excessively
  - [ ] No "WebSocket disconnected" errors

## 🌐 Pre-Deployment (For Vercel/Railway/etc)

- [ ] **Code Pushed to GitHub**
  ```bash
  git status
  git push origin main
  # Should show all changes committed
  ```

- [ ] **README Updated**
  - [ ] SETUP.md present and clear
  - [ ] README.md mentions database setup
  - [ ] Deployment instructions included

- [ ] **Environment Variables Listed**
  - [ ] `.env.example` shows all required vars
  - [ ] DATABASE_URL clearly marked as REQUIRED

- [ ] **Build Command Correct**
  - [ ] `next build` runs successfully
  - [ ] No build-time errors

- [ ] **Git Ignores Secrets**
  ```bash
  cat .gitignore
  # Should contain: .env, .env.local, .env.*.local
  ```

## 🚀 Deployment-Specific

### For Vercel Deployment:
- [ ] **Vercel Account Created** (vercel.com)
- [ ] **GitHub Repo Connected**
- [ ] **Environment Variables Added in Dashboard**
  - [ ] DATABASE_URL
  - [ ] NEXT_PUBLIC_SOCKET_URL (if different from domain)
- [ ] **Deploy Preview Works**
  - [ ] Test single player
  - [ ] Test multiplayer with 2 windows
- [ ] **Production Domain Confirmed**
  - [ ] App loads at https://your-domain.vercel.app
  - [ ] Multiplayer syncs correctly

### For Other Platforms:
- [ ] **Railway/AWS/Render Dashboard Set Up**
- [ ] **Database Provisioned** (separate from Vercel if needed)
- [ ] **Environment Variables Configured**
- [ ] **Deployment Successful**
  - [ ] Check deployment logs for errors
  - [ ] App accessible at public URL

## 📋 Final Verification

- [ ] **All checkboxes above are checked** ✅
- [ ] **No open TODOs in code**
  ```bash
  grep -r "TODO\|FIXME\|XXX" src/
  # Should return nothing critical
  ```
- [ ] **No console.log() statements** (optional cleanup)
- [ ] **Mobile Responsive** (test on phone)
  - [ ] Buttons clickable
  - [ ] Cards readable
  - [ ] No overflow issues

## 🎉 Deployment Ready!

Once all checks pass, you can:

1. **Deploy to Vercel**
   ```bash
   # Push to GitHub
   git push origin main
   # Deploy happens automatically
   ```

2. **Share with Users**
   - [ ] Send Vercel URL to friends
   - [ ] Post on social media
   - [ ] Get feedback

3. **Monitor Deployment**
   - [ ] Check Vercel Dashboard for errors
   - [ ] Monitor database for issues
   - [ ] Test multiplayer with real users

## 🆘 Troubleshooting

### Build Fails
```bash
npm run build
# Check for TypeScript errors
npx tsc --noEmit

# Clear cache
rm -rf .next
npm run build
```

### Database Connection Fails
```bash
# Verify DATABASE_URL
echo $DATABASE_URL

# Test connection
npx prisma db validate

# Re-initialize
npx prisma migrate deploy
npm run seed
```

### Multiplayer Not Syncing
- [ ] Check Socket.IO is installed: `npm list socket.io`
- [ ] Verify NEXT_PUBLIC_SOCKET_URL is correct
- [ ] Check browser console for WebSocket errors
- [ ] Test on same local network (different computers)

---

**Last Updated:** Ready for deployment
**Status:** ✅ All systems go!
