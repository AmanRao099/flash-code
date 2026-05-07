# 🏗️ Architecture & Developer Guide

Complete technical guide for understanding Flash-Code's architecture, codebase, and how to extend it.

## 📐 Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                   USER BROWSER                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ React Components (TypeScript)                        │   │
│  │ - Home page (Single vs Multi selection)             │   │
│  │ - FlashCard (3D flip animation)                     │   │
│  │ - MultiplayerLobby (Room code input)                │   │
│  │ - MultiplayerGame (Live leaderboard)               │   │
│  └──────────────────────────────────────────────────────┘   │
│               ↕ (HTTP + WebSocket)                          │
└─────────────────────────────────────────────────────────────┘
                        ↕
┌─────────────────────────────────────────────────────────────┐
│                   NEXT.JS SERVER                            │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ API Routes (TypeScript)                             │   │
│  │ - GET/POST /api/cards (Flashcard queries)          │   │
│  │ - POST /api/rooms (Room CRUD operations)           │   │
│  │ - WS /api/socket (Real-time events)                │   │
│  └──────────────────────────────────────────────────────┘   │
│               ↕ (SQL queries)                               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ Prisma ORM (Type-safe database access)             │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                        ↕
┌─────────────────────────────────────────────────────────────┐
│                 POSTGRESQL DATABASE                         │
│ ┌──────────────┐  ┌──────────────┐  ┌──────────────┐       │
│ │ FlashCard    │  │ GameRoom     │  │ Player       │       │
│ │ - id         │  │ - id         │  │ - id         │       │
│ │ - question   │  │ - code       │  │ - roomId     │       │
│ │ - answer     │  │ - expiresAt  │  │ - name       │       │
│ │ - category   │  │ - status     │  │ - score      │       │
│ └──────────────┘  └──────────────┘  └──────────────┘       │
└─────────────────────────────────────────────────────────────┘
```

## 📁 Directory Structure

```
flash-code/
├── src/
│   ├── app/                          # Next.js App Router
│   │   ├── page.tsx                  # Main application (game modes)
│   │   ├── layout.tsx                # Root layout
│   │   ├── globals.css               # Global styles
│   │   └── api/                      # API routes
│   │       ├── cards/
│   │       │   └── route.ts          # GET /api/cards
│   │       └── rooms/
│   │           └── route.ts          # POST /api/rooms (CRUD)
│   ├── components/                   # React components
│   │   ├── FlashCard.tsx             # 3D flip card
│   │   ├── ProgressBar.tsx           # Progress indicator
│   │   ├── CategoryCard.tsx          # Category selector
│   │   ├── MultiplayerLobby.tsx      # Room creation/joining
│   │   └── MultiplayerGame.tsx       # Live gameplay
│   ├── pages/                        # Pages API router
│   │   └── api/
│   │       └── socket.ts             # WebSocket handler
│   └── lib/                          # Utilities
│       ├── prisma.ts                 # Prisma singleton
│       ├── socket.ts                 # Socket.IO setup
│       └── types.ts                  # TypeScript types
├── prisma/                           # Database
│   ├── schema.prisma                 # Database models
│   └── seed.js                       # Initial data
├── public/                           # Static files
├── node_modules/                     # Dependencies
├── .env.example                      # Environment template
├── next.config.mjs                   # Next.js config
├── tsconfig.json                     # TypeScript config
├── tailwind.config.ts                # Tailwind CSS config
├── package.json                      # Dependencies
├── vercel.json                       # Vercel config
└── README.md                         # Documentation
```

## 🔄 Data Flow

### Single Player Flow
```
User visits page
    ↓
selects "Single Player"
    ↓
selects Category
    ↓
fetches /api/cards?category=...
    ↓
displays flashcards from database
    ↓
user clicks flip button
    ↓
shows answer + difficulty
    ↓
user clicks correct/wrong
    ↓
score updated in component state
    ↓
progresses to next card
    ↓
all cards done → shows results
```

### Multiplayer Flow
```
Player 1 creates room
    ↓
POST /api/rooms (action: CREATE)
    ↓
generates unique 8-char code
    ↓
saves to GameRoom table
    ↓
returns room code to frontend
    ↓
displays room code for copying

Player 2 joins with code
    ↓
POST /api/rooms (action: JOIN, code: "ABC12345")
    ↓
validates room exists + not expired
    ↓
adds player to database
    ↓
socket.emit('player_joined')
    ↓
both players see joined notification

Game starts
    ↓
socket.emit('card_flipped')
    ↓
socket.io broadcasts to all in room
    ↓
both browsers update scores
    ↓
same flow for card progression
    ↓
game end → socket.emit('game_finished')
    ↓
show results with rankings
```

## 💾 Database Models

### FlashCard
```typescript
model FlashCard {
  id        String   @id @default(cuid())
  question  String
  answer    String
  category  String
  difficulty String  // "easy", "medium", "hard"
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  
  // Indexes for fast queries
  @@index([category])
}
```

### GameRoom
```typescript
model GameRoom {
  id        String   @id @default(cuid())
  code      String   @unique // 8-char room code
  status    String   @default("waiting") // "waiting", "playing", "finished"
  expiresAt DateTime // 24 hours from creation
  createdAt DateTime @default(now())
  
  // Relations
  players   Player[]  // 1:N relationship
  
  // Indexes
  @@index([code])
  @@index([status])
  @@index([expiresAt])
}
```

### Player
```typescript
model Player {
  id        String   @id @default(cuid())
  name      String
  score     Int      @default(0)
  answered  Int      @default(0) // cards answered
  
  // Foreign key
  roomId    String
  room      GameRoom @relation(fields: [roomId], references: [id], onDelete: Cascade)
  
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  
  @@index([roomId])
}
```

## 🔌 Socket.IO Events

### Client → Server Events
```typescript
// Player joins multiplayer room
socket.emit('join_room', {
  roomId: string,
  playerName: string,
  playerScore: number
})

// Player flips a card
socket.emit('card_flipped', {
  roomId: string,
  playerId: string,
  isCorrect: boolean,
  newScore: number
})

// Player moves to next card
socket.emit('next_card', {
  roomId: string,
  currentCardIndex: number
})

// Game finished
socket.emit('game_finished', {
  roomId: string,
  finalScore: number
})

// Player leaves room
socket.emit('leave_room', {
  roomId: string,
  playerId: string
})
```

### Server → Client Events
```typescript
// New player joined
'player_joined', {
  playerName: string,
  playerCount: number,
  players: Player[]
}

// Player score updated
'score_updated', {
  playerId: string,
  newScore: number,
  players: Player[]
}

// Card changed
'card_changed', {
  cardIndex: number
}

// Game completed
'game_completed', {
  rankings: { playerId, name, score }[]
}

// Player left
'player_left', {
  playerName: string,
  playerCount: number
}
```

## 📝 API Endpoints

### GET /api/cards
**Purpose:** Retrieve flashcards

**Query Parameters:**
```
?category=React
?difficulty=medium
?limit=10
```

**Response:**
```json
{
  "cards": [
    {
      "id": "abc123",
      "question": "What's a React Hook?",
      "answer": "A function that lets you 'hook into' React features",
      "category": "React",
      "difficulty": "medium"
    }
  ]
}
```

**Error Responses:**
```
400 - Invalid query parameters
500 - Database error
```

---

### POST /api/rooms
**Purpose:** Room CRUD operations

**Request:**
```json
{
  "action": "CREATE|JOIN|GET_ROOM|UPDATE_SCORE|UPDATE_STATUS|DELETE_ROOM",
  "playerName": "Alice",
  "roomCode": "ABC12345",
  "playerId": "xyz789",
  "scoreIncrement": 10
}
```

**CREATE Response:**
```json
{
  "success": true,
  "room": {
    "id": "room123",
    "code": "ABC12345",
    "createdAt": "2024-01-15T10:30:00Z",
    "expiresAt": "2024-01-16T10:30:00Z"
  }
}
```

**JOIN Response:**
```json
{
  "success": true,
  "playerId": "player456",
  "room": {
    "code": "ABC12345",
    "players": [
      {"id": "player456", "name": "Alice", "score": 0},
      {"id": "player789", "name": "Bob", "score": 3}
    ]
  }
}
```

**Error Responses:**
```
400 - Invalid action or parameters
404 - Room not found
410 - Room expired
409 - Room full (max 4 players)
500 - Database error
```

---

### WS /api/socket
**Purpose:** Real-time multiplayer synchronization

**Connection:**
```javascript
import io from 'socket.io-client'

const socket = io('http://localhost:3000', {
  path: '/api/socket',
  reconnection: true,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
  reconnectionAttempts: 5
})
```

## 🎯 Key Components

### FlashCard.tsx
**Purpose:** 3D flip card with Framer Motion animation

**Props:**
```typescript
interface FlashCardProps {
  question: string
  answer: string
  difficulty: 'easy' | 'medium' | 'hard'
  category: string
  onCorrect: () => void
  onWrong: () => void
}
```

**Features:**
- Click to flip between question/answer
- Framer Motion 3D rotation
- Difficulty indicator (color)
- Category badge

**Usage:**
```tsx
<FlashCard
  question="What is React?"
  answer="A JavaScript library for UIs"
  difficulty="easy"
  category="React"
  onCorrect={() => setScore(score + 1)}
  onWrong={() => {}}
/>
```

---

### MultiplayerGame.tsx
**Purpose:** Live multiplayer game view with leaderboard

**Props:**
```typescript
interface MultiplayerGameProps {
  roomCode: string
  players: Player[]
  currentCard: FlashCard
  cardIndex: number
  totalCards: number
}
```

**Real-time Updates:**
- Leaderboard refreshes when scores change
- Card index syncs across all players
- Rankings update in real-time

---

## 🔐 Security Best Practices

### Input Validation
```typescript
// All API routes validate input
if (!playerName || playerName.trim().length === 0) {
  return NextResponse.json(
    { error: 'Invalid player name' },
    { status: 400 }
  )
}
```

### Rate Limiting (Recommended)
```typescript
// Add to production deployments
import Ratelimit from '@upstash/ratelimit'

const ratelimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(10, '1 h')
})

const { success } = await ratelimit.limit(ip)
if (!success) return json({ error: 'Too many requests' }, { status: 429 })
```

### Database Security
```typescript
// Always use parameterized queries (Prisma does this)
// ✅ Safe:
const cards = await prisma.flashCard.findMany({
  where: { category: userInput }
})

// ❌ Never:
const cards = await db.query(`SELECT * FROM FlashCard WHERE category = '${category}'`)
```

### CORS Configuration (Socket.IO)
```typescript
const io = new Server(res.socket.server, {
  cors: {
    origin: process.env.NEXT_PUBLIC_APP_URL,
    methods: ['GET', 'POST'],
    credentials: true
  }
})
```

## 🚀 Performance Optimization

### Database Query Optimization
```typescript
// ❌ N+1 query problem
const rooms = await prisma.gameRoom.findMany()
for (const room of rooms) {
  const players = await prisma.player.findMany({
    where: { roomId: room.id }
  })
}

// ✅ Better with relations
const rooms = await prisma.gameRoom.findMany({
  include: { players: true }
})
```

### Component Rendering
```typescript
// ✅ Memoize heavy components
export const FlashCard = React.memo(({ question, answer }) => {
  // Re-renders only when props change
})

// ✅ Use useCallback for handlers
const handleFlip = useCallback(() => {
  // only recreated when dependencies change
}, [dependencies])
```

### API Response Caching
```typescript
// Add cache headers to GET endpoints
export async function GET(request) {
  // Cache for 60 seconds
  return NextResponse.json(data, {
    headers: { 'Cache-Control': 'public, max-age=60' }
  })
}
```

## 📊 Monitoring & Debugging

### Enable Debug Logging
```bash
# Prisma
export DEBUG="prisma:*"
npm run dev

# Socket.IO
export DEBUG="socket.io:*"
npm run dev

# Next.js
export DEBUG="next:*"
npm run dev
```

### Database Monitoring
```bash
# Open Prisma Studio GUI
npm run db:studio
# http://localhost:5555

# Check query performance
# Look at execution times in Studio
```

### Exception Handling
```typescript
// All endpoints should have try-catch
try {
  const room = await prisma.gameRoom.findUnique({
    where: { code }
  })
} catch (error) {
  console.error('Database error:', error)
  return NextResponse.json(
    { error: 'Internal server error' },
    { status: 500 }
  )
}
```

## 🔄 Git Workflow

```bash
# Create feature branch
git checkout -b feature/add-leaderboards

# Make changes
git add src/
git commit -m "feat: Add global leaderboards"

# Push to GitHub
git push origin feature/add-leaderboards

# Create Pull Request (GitHub UI)
# Ask for code review
# Merge when approved

# Back to main
git checkout main
git pull origin main
```

## 📚 Adding New Features

### Adding a New Flashcard Category

1. **Add to database seed:**
```javascript
// prisma/seed.js
const flashcards = [
  // ... existing cards
  {
    question: "What's Kubernetes?",
    answer: "Container orchestration platform",
    category: "DevOps",
    difficulty: "hard"
  }
]
```

2. **Update CategoryCard component:**
```typescript
// src/components/CategoryCard.tsx
const categories = [
  'React', 'Next.js', 'TypeScript', 'Database', 'DevOps'
]
```

3. **Test:**
```bash
npm run seed
npm run dev
# Check DevOps cards appear
```

---

### Adding a Custom Database Field

1. **Update schema:**
```prisma
// prisma/schema.prisma
model FlashCard {
  // ... existing fields
  tags String[] @default([])  // New field
}
```

2. **Create migration:**
```bash
npx prisma migrate dev --name add_tags_to_flashcard
```

3. **Update seed:**
```javascript
// prisma/seed.js
tags: ['async', 'state']
```

4. **Update components:**
```tsx
// Show tags in FlashCard component
<div className="tags">{card.tags.join(', ')}</div>
```

---

## 🧪 Testing Strategy

### Unit Tests (Jest)
```typescript
// tests/FlashCard.test.ts
describe('FlashCard', () => {
  it('should flip on click', () => {
    const { getByText } = render(
      <FlashCard question="Q" answer="A" />
    )
    fireEvent.click(getByText('Q'))
    expect(getByText('A')).toBeInTheDocument()
  })
})
```

### Integration Tests
```typescript
// tests/api/cards.test.ts
describe('GET /api/cards', () => {
  it('should return flashcards', async () => {
    const res = await fetch('/api/cards?category=React')
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.cards.length).toBeGreaterThan(0)
  })
})
```

### E2E Tests (Playwright)
```typescript
// tests/e2e/multiplayer.spec.ts
test('multiplayer game flow', async ({ browser }) => {
  const page1 = await browser.newPage()
  const page2 = await browser.newPage()
  
  // Player 1 creates room
  await page1.click('button:has-text("Create Room")')
  const code = await page1.textContent('.room-code')
  
  // Player 2 joins
  await page2.click('button:has-text("Join Room")')
  await page2.fill('input', code)
  await page2.click('button:has-text("Join")')
  
  // Both should see same card
  const card1 = await page1.textContent('.card-question')
  const card2 = await page2.textContent('.card-question')
  expect(card1).toBe(card2)
})
```

---

## 📖 Code Standards

### TypeScript
- Prefer `interface` for objects, `type` for unions
- Always type components with generics
- Use strict mode: `"strict": true`

### React
- Use functional components with hooks
- Memoize expensive components
- Keep components small and focused

### Tailwind CSS
- Use utility classes (no custom CSS when possible)
- Create component classes for repeated patterns:
```css
@layer components {
  .btn-primary {
    @apply px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600;
  }
}
```

### Prisma
- Use transactions for multi-step operations
- Add indexes to frequently queried fields
- Document complex queries with comments

---

## 🎓 Learning Resources

- **Next.js**: https://nextjs.org/docs
- **Prisma**: https://prisma.io/docs
- **TypeScript**: https://typescriptlang.org/docs
- **PostgreSQL**: https://postgresql.org/docs
- **Socket.IO**: https://socket.io/docs
- **Tailwind CSS**: https://tailwindcss.com/docs
- **React Hooks**: https://react.dev/reference/react

---

**Status:** ✅ Architecture Ready!
