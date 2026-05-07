# 🆘 Troubleshooting Guide

Complete troubleshooting Guide for Flash-Code. Find your issue and follow the solution.

## 📦 Installation & Setup

### "npm install fails"

**Error:**
```
npm ERR! code ERESOLVE
npm ERR! ERESOLVE unable to resolve dependency tree
```

**Solution:**
```bash
# Clear npm cache
npm cache clean --force

# Use legacy peer deps flag
npm install --legacy-peer-deps

# OR use newer npm resolution
npm install --force
```

---

### "Node version too old"

**Error:**
```
Node version must be >= 16.x
```

**Solution:**
```bash
# Check current version
node --version

# Install newer Node.js from nodejs.org
# OR use Node Version Manager:
nvm install 18
nvm use 18
```

---

## 🗄️ Database Issues

### "DATABASE_URL not set"

**Error:**
```
Error: Invalid `prisma.flashCard.findMany()` invocation:
Missing the required argument `url` for `client.findMany()`.
```

**Solution 1 (Easiest):**
```bash
npx create-db
# This creates a free database and sets DATABASE_URL automatically
```

**Solution 2 (Manual):**
```bash
# 1. Create .env file in project root
touch .env

# 2. Add your DATABASE_URL
echo 'DATABASE_URL="postgresql://user:pass@localhost:5432/flashcode"' > .env

# 3. Verify it's set
cat .env
```

---

### "Connection timeout"

**Error:**
```
Error: P1002: The server at `...` couldn't be reached within 5s
```

**Solutions:**

1. **Check database is running:**
   ```bash
   # For local PostgreSQL
   pg_isready -h localhost -p 5432
   ```

2. **Verify connection string:**
   ```bash
   # Should be: postgresql://user:password@host:port/database
   echo $DATABASE_URL
   ```

3. **Check firewall/network:**
   - If remote database, ensure IP is whitelisted
   - Check database dashboard for connection limits

4. **Test connection:**
   ```bash
   npx prisma db validate
   ```

---

### "Migration failed"

**Error:**
```
Error: P3009: Failure in a migration hook...
```

**Solutions:**

**Option 1 (If safe - clears all data!):**
```bash
# Reset entire database
npx prisma migrate reset
# Confirms: This will delete all data
# This re-creates schema and seeds
```

**Option 2 (Keep data):**
```bash
# Manually run pending migrations
npx prisma migrate deploy

# Create new migration for schema changes
npx prisma migrate dev --name fix_schema

# Check status
npx prisma migrate status
```

**Option 3 (Push schema directly):**
```bash
# If no migration history needed
npx prisma db push

# Warning: May lose data if schema conflicts
```

---

### "Flashcards not showing"

**Error:**
Database query returns empty array

**Solution:**
```bash
# 1. Verify database has data
npm run db:studio
# Check FlashCard table - should show 10 cards

# 2. If empty, seed database
npm run seed

# 3. Check logs
# Look for: "Seeded [N] flashcards"

# 4. Restart dev server
npm run dev
```

---

## 🔨 Build & Runtime Issues

### "Build fails with TypeScript errors"

**Error:**
```
error TS xxxx: ...
```

**Solution:**
```bash
# 1. Check error message carefully
npm run build
# Read the error - it tells you the issue

# 2. Common fixes:
# - Missing import statement
# - Type mismatch (add type annotation)
# - Missing dependency (npm install)

# 3. Verify types
npx tsc --noEmit

# 4. Check specific file
npx tsc --noEmit src/app/page.tsx
```

---

### "Port 3000 already in use"

**Error:**
```
Error: listen EADDRINUSE: address already in use :::3000
```

**Solutions:**

**Option 1 (Use different port):**
```bash
npm run dev -- -p 3001
# Open http://localhost:3001
```

**Option 2 (Kill process):**
```bash
# Windows
netstat -ano | findstr :3000
taskkill /PID <PID> /F

# Mac/Linux
lsof -i :3000
kill -9 <PID>
```

**Option 3 (Restart everything):**
```bash
# Stop all node processes
killall node

# Restart
npm run dev
```

---

### "Module not found"

**Error:**
```
Error: Cannot find module '@/components/SomeName'
```

**Common Causes:**
- File doesn't exist
- Wrong path (check @ alias is set up)
- File not yet created

**Solutions:**
1. Check file exists: `ls src/components/` 
2. Verify import path matches exact filename
3. Install missing package: `npm install package-name`
4. Check `tsconfig.json` has correct `@` alias:
   ```json
   {
     "compilerOptions": {
       "baseUrl": ".",
       "paths": {
         "@/*": ["src/*"]
       }
     }
   }
   ```

---

## 🎮 Game & UI Issues

### "Flashcards not flipping"

**Issue:**
Cards display but don't flip on click

**Solutions:**

1. **Check Framer Motion is installed:**
   ```bash
   npm list framer-motion
   # Should show version 10.x or higher
   
   # If missing:
   npm install framer-motion
   ```

2. **Check component renders:**
   ```bash
   # Open DevTools → Elements
   # Find: <div class="flip-card-inner">
   # Should have transform: rotateY(...)
   ```

3. **Check no CSS overriding:**
   ```bash
   # Open DevTools → Styles
   # Look for conflicting CSS
   ```

4. **Test in new browser tab:**
   - Clear cache: Ctrl+Shift+Delete
   - Restart dev server
   - Test again

---

### "Buttons not working"

**Issue:**
Click buttons but nothing happens

**Solutions:**

1. **Check JavaScript enabled:**
   - Browser JavaScript enabled
   - No browser extensions blocking JS

2. **Check for console errors:**
   - DevTools → Console
   - Look for red error messages

3. **Check event handlers:**
   ```bash
   # In src/app/page.tsx
   # Verify onClick handlers are defined
   ```

4. **Clear browser cache:**
   ```bash
   # Ctrl+Shift+Delete (Windows)
   # Cmd+Shift+Delete (Mac)
   # Select "All time"
   ```

---

### "UI not responsive on mobile"

**Issue:**
App doesn't fit on phone screen

**Solutions:**

1. **Check viewport meta tag:**
   ```bash
   # In src/app/layout.tsx
   # Should have: <meta name="viewport" content="width=device-width, initial-scale=1">
   ```

2. **Test responsive design:**
   - DevTools (F12) → Click device toggle (top-left)
   - Select iPhone or Android

3. **Force mobile view:**
   ```bash
   # In browser, resize to mobile width (375px)
   # Test all buttons clickable
   ```

---

## 🔌 Multiplayer Issues

### "Can't create room"

**Error:**
Button click doesn't create room

**Solutions:**

1. **Check API endpoint:**
   ```bash
   # Verify /api/rooms exists
   curl http://localhost:3000/api/rooms
   # Should return OK or error (not 404)
   ```

2. **Check database connection:**
   ```bash
   npx prisma db validate
   # Should show ✓ Connection successful
   ```

3. **Check browser console:**
   - DevTools → Console
   - Look for network errors (red)

4. **Test API directly:**
   ```bash
   curl -X POST http://localhost:3000/api/rooms \
     -H "Content-Type: application/json" \
     -d '{"action":"CREATE","playerName":"Test"}'
   ```

---

### "Can't join room"

**Error:**
"Invalid room code" even with valid code

**Solutions:**

1. **Check room hasn't expired:**
   - Rooms last 24 hours
   - If created yesterday, code won't work

2. **Check room not full:**
   - Max 4 players per room
   - If 4 players already, can't join

3. **Check room code format:**
   - Should be 8 characters
   - All uppercase
   - No spaces

4. **Check database:**
   ```bash
   npm run db:studio
   # Look at GameRoom table
   # Verify room exists and expiresAt is in future
   ```

---

### "Multiplayer not syncing"

**Error:**
Scores/cards not updating across windows

**Solutions:**

1. **Check Socket.IO installed:**
   ```bash
   npm list socket.io socket.io-client
   # Both should show version 4.7.2
   ```

2. **Check Socket.IO server running:**
   ```bash
   # Check /pages/api/socket.ts exists
   ls src/pages/api/socket.ts
   # If missing, create it (see docs)
   ```

3. **Check WebSocket connection:**
   ```bash
   # DevTools → Network → filter "WS"
   # Should show socket.io WebSocket connection
   # Should be "101 Switching Protocols"
   ```

4. **Check CORS setting:**
   - If frontend and backend on different domains
   - Verify Socket.IO CORS config allows it
   - See src/pages/api/socket.ts

5. **Check browser allows WebSockets:**
   ```bash
   # In DevTools Console:
   console.log(navigator.onLine)
   # Should be: true
   ```

6. **Test on same network:**
   - Mobile and desktop on WiFi
   - Get computer's IP: `ipconfig` (Windows) or `ifconfig` (Mac/Linux)
   - Visit `http://YOUR_IP:3000` on mobile

---

### "WebSocket disconnected"

**Error:**
```
WebSocket disconnection detected
```

**Solutions:**

1. **Check internet connection:**
   - Both devices online?
   - Stable connection?

2. **Check server is running:**
   ```bash
   npm run dev
   # Server should show: ▲ Next.js ...
   ```

3. **Check Socket.IO server alive:**
   ```bash
   # Terminal should show Socket.IO logs
   # If not, restart: npm run dev
   ```

4. **Check firewall:**
   - WebSocket port (usually 3000) not blocked
   - Try different network

5. **Restart everything:**
   ```bash
   npm run dev
   # Then refresh browser
   ```

---

## 🚀 Deployment Issues

### "Deploy to Vercel fails"

**Error:**
Build fails on Vercel

**Solutions:**

1. **Check build works locally:**
   ```bash
   npm run build
   # Should show Exit Code: 0
   ```

2. **Check git history clean:**
   ```bash
   git status
   # Should show: "nothing to commit, working tree clean"
   ```

3. **Check environment variables:**
   - Vercel Dashboard → Settings → Environment Variables
   - DATABASE_URL must be set
   - Match your local .env exactly

4. **Check build command:**
   - Vercel Settings → Build Command
   - Should be: `next build`

5. **Check output directory:**
   - Should be: `.next`

6. **View build logs:**
   - Vercel Dashboard → Deployments
   - Click failed deployment
   - Read error message carefully

---

### "Multiplayer doesn't work in production"

**Issue:**
Works locally but not on Vercel

**Solutions:**

1. **Check NEXT_PUBLIC_SOCKET_URL:**
   ```bash
   # In Vercel environment variables
   # Should be: https://your-domain.vercel.app
   # NOT: http://localhost:3000
   ```

2. **Check Socket.IO CORS:**
   - In src/pages/api/socket.ts
   - Verify production domain allowed

3. **Check database connection:**
   - Production DATABASE_URL working?
   - Try querying: `npm run db:studio`

4. **Check WebSocket compatibility:**
   - Some hosting blocks WebSockets
   - Vercel ✅ supports WebSockets
   - Check your provider's docs

---

### "Database fails in production"

**Error:**
"DATABASE_URL not set" on Vercel

**Solutions:**

1. **Verify environment variable:**
   - Vercel Dashboard → Settings → Environment Variables
   - Find DATABASE_URL
   - Should show value (redacted)

2. **Redeploy after adding variable:**
   ```bash
   # Vercel Dashboard → Deployments → Redeploy
   # Click the ⚠️ deployment
   # Re-run deployment
   ```

3. **Check database is running:**
   - If using Vercel Postgres, check status
   - If using Railway/Neon, check their dashboard

4. **Test connection:**
   ```bash
   # After deploying
   # Open app and trigger database query
   # Check Vercel Function logs
   ```

---

## 🐛 General Debugging

### "Enable Debug Logging"

```bash
# For Prisma queries
export DEBUG="prisma:*"
npm run dev

# For Socket.IO
export DEBUG="socket.io:*"
npm run dev

# For Next.js
export NODE_DEBUG="http,events"
npm run dev
```

### "Check System Logs"

```bash
# Windows
npm run dev 2>&1 | tee debug.log

# Mac/Linux
npm run dev > debug.log 2>&1 &
tail -f debug.log
```

### "Use Chrome DevTools"

1. **F12** to open Dev Tools
2. **Ctrl+Shift+J** for Console
3. **Ctrl+Shift+I** for Inspector
4. **Ctrl+Shift+E** for Network
5. Use `console.log()` to debug

### "Common Patterns"

```javascript
// Debug network requests
console.log('Fetching cards from:', URL)
const response = await fetch(URL)
console.log('Response:', response)

// Debug Prisma
const cards = await prisma.flashCard.findMany()
console.log('Found cards:', cards.length)

// Debug Socket.IO
socket.on('connect', () => console.log('Socket connected!'))
socket.on('error', (err) => console.error('Socket error:', err))
```

---

## 📞 Still Stuck?

1. **Check all docs:**
   - SETUP.md - Setup instructions
   - DATABASE.md - Database help
   - DEPLOYMENT.md - Hosting help
   - README.md - Feature overview

2. **Search error message:**
   - Google the exact error
   - Check Stack Overflow
   - Check package docs (Prisma, Next.js, Socket.IO)

3. **Create minimal test:**
   - Test single player first
   - Then test multiplayer
   - Isolate the issue

4. **Reset everything:**
   ```bash
   rm .env node_modules package-lock.json
   npm install
   npx create-db
   npx prisma migrate deploy
   npm run seed
   npm run dev
   ```

---

**Last Updated:** Production Ready
**Status:** ✅ Most common issues covered!
