# Flash-Code Multiplayer Guide

## 🎮 Overview

Flash-Code now includes a full-featured multiplayer battle mode where you can compete against friends in real-time quiz competitions. Create rooms, invite friends via unique codes, and compete on live leaderboards!

## 🚀 Getting Started with Multiplayer

### Launching Multiplayer Mode

1. Start the application: `npm run dev`
2. Navigate to http://localhost:3000
3. Click on **Multiplayer Battle** from the game mode selection screen
4. You'll see the multiplayer lobby with options to **Create Room** or **Join Room**

## 📋 Game Modes

### Create Room

1. Click **Create Room** in the multiplayer lobby
2. Enter your player name
3. Select a category (React, Next.js, TypeScript, Database, or All)
4. Click **Create Room**
5. Share the 8-character room code with friends
6. Friends can join using this code
7. Click **Start Game** to begin when ready

**Room Code Format:** `ABC12345` (8 characters, uppercase)

### Join Room

1. Click **Join Room** in the multiplayer lobby
2. Enter your player name
3. Enter the 8-character room code shared by the room creator
4. Click **Join Room**
5. Wait for the host to start the game
6. Game begins when the host clicks **Start Game**

## 🎯 During Gameplay

### Leaderboard

The live leaderboard displays:
- **Player Rank**: Visual ranking (1, 2, 3, etc.)
- **Player Name**: Each player's display name
- **Current Score**: Number of cards answered correctly
- **Answer Status**: ✓ indicator if player has answered current card

### Controls

- **Next Card**: Move to the next flashcard
- **Click Card**: Flip the card to reveal the answer (scores a point)
- **Leave**: Exit the game at any time

### Scoring

Players earn points by:
- Flipping cards to see answers (reveals understanding of the concept)
- Progressing through all available cards in the selected category

## 🏆 End Game Results

After all flashcards are answered:

1. **Final Leaderboard**: Shows all players ranked by score
2. **Final Ranking**: Displays your rank (1st, 2nd, 3rd, etc.)
3. **Accuracy**: Shows percentage of cards you answered
4. **Option to Play Again**: Start a new game with the same players
5. **Option to Exit**: Return to main menu

## 🏛️ Architecture

### Room Management (`/api/rooms`)

The room management API handles:
- **CREATE**: Initialize a new game room with a unique ID
- **JOIN**: Add a player to an existing room
- **GET_ROOM**: Retrieve room status and player list

### In-Memory Storage

Currently, rooms are stored in an in-memory Map structure:

```typescript
interface Room {
  id: string;
  name: string;
  category: string;
  players: Map<playerId, PlayerData>;
  maxPlayers: number;
  currentCardIndex: number;
  gameStatus: "WAITING" | "IN_PROGRESS" | "FINISHED";
  createdAt: Date;
}
```

**Note**: In-memory storage means rooms are lost when the server restarts. For production, implement persistent database storage.

### Player Data

Each player in a room has:
- `id`: Unique player identifier
- `name`: Display name chosen by player
- `score`: Current quiz score
- `answered`: Whether they've answered the current card
- `correctAnswer`: Whether their answer was correct (for future use)

## 🔧 Implementation Details

### Components

#### MultiplayerLobby.tsx
- **Purpose**: Room creation and joining interface
- **States**: 
  - `mode`: menu, create, or join modes
  - `playerName`: Player's display name
  - `roomId`: Room code for joining
  - `selectedCategory`: Quiz category
  - `createdRoomId`: ID of newly created room
  - `loading`: Loading state during API calls
- **Key Functions**:
  - `handleCreateRoom()`: Creates new game room
  - `handleJoinRoom()`: Joins existing room
  - `copyRoomId()`: Copies room code to clipboard

#### MultiplayerGame.tsx
- **Purpose**: Live game interface with leaderboard
- **Props**:
  - `roomId`: Current game room ID
  - `playerName`: Player's name
  - `playerId`: Unique player ID
  - `category`: Quiz category
  - `onLeave`: Callback when leaving game
- **Features**:
  - Real-time player scoreboard
  - Live progress tracking
  - Final results with rankings
  - Play again functionality

### API Endpoints

#### POST /api/rooms

**Create Room:**
```javascript
const response = await fetch("/api/rooms", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    action: "CREATE",
    category: "React",
    maxPlayers: 4
  })
});
const { roomId } = await response.json();
```

**Join Room:**
```javascript
const response = await fetch("/api/rooms", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    action: "JOIN",
    roomId: "a1b2c3d4-...",
    playerName: "John Doe"
  })
});
const { playerId } = await response.json();
```

**Get Room Info:**
```javascript
const response = await fetch("/api/rooms", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    action: "GET_ROOM",
    roomId: "a1b2c3d4-..."
  })
});
const { room } = await response.json();
```

## 💾 Data Flow

```
User Opens App
    ↓
Select Game Mode (Single/Multiplayer)
    ↓
(Multiplayer Path)
    ↓
Multiplayer Lobby
    ├─ Create Room
    │   ├─ POST /api/rooms (CREATE)
    │   └─ DisplayRoom Code
    │
    └─ Join Room
        ├─ Enter Room Code
        ├─ POST /api/rooms (JOIN)
        └─ Wait for Game Start
    ↓
Game Start
    ├─ Fetch Flashcards from /api/cards
    ├─ Initialize Multiplayer State
    └─ Display Live Leaderboard
    ↓
Gameplay Loop
    ├─ Display Flashcard
    ├─ Player Flips Card
    ├─ Score Updates
    └─ Next Card or Finish
    ↓
Game Complete
    ├─ Calculate Final Scores
    ├─ Display Rankings
    └─ Option to Play Again or Exit
```

## 🔐 Current Limitations

**In-Memory Storage:**
- Rooms are lost on server restart
- No persistent player data
- Single server instance only (no clustering)

**Lack of Real-Time Sync:**
- Current implementation uses polling
- Socket.IO integration prepared but not yet implemented
- Players must manually click "Next Card" (no auto-sync)

**Single Room Instance:**
- Each room can only exist on one server
- No distributed gameplay across multiple servers
- Limited horizontal scaling

## 📈 Planned Improvements

### Phase 1: Real-Time Sync
- Implement Socket.IO for instant updates
- Automatic card progression across all players
- Live answer validation

### Phase 2: Persistence
- Add MongoDB or PostgreSQL
- Persistent room storage
- Player statistics and history

### Phase 3: Advanced Features
- User authentication
- Player profiles and achievements
- Game statistics and analytics
- Seasonal leaderboards
- Friends system
- Game invitations

### Phase 4: Scale
- Horizontal scaling with Redis
- Microservices architecture
- CDN for static assets
- Load balancing

## 🐛 Troubleshooting

### Room Not Found
- Verify room code is correct (8 characters, uppercase)
- Check that room hasn't expired
- Try creating a new room instead

### Player Score Not Updating
- Click the card to flip it (activates scoring)
- Check your internet connection
- Refresh the page and rejoin

### Unable to Create Room
- Ensure you've entered a player name
- Check that server is running
- Try again in a few moments

### Can't Join Room
- Verify the room code matches exactly
- Ensure the room hasn't reached max players (4)
- Check that the room hasn't timed out

## 📚 Code Examples

### Joining a Room (Client Side)

```typescript
async function joinGame(roomCode: string, playerName: string) {
  const response = await fetch("/api/rooms", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "JOIN",
      roomId: roomCode,
      playerName: playerName
    })
  });

  if (response.ok) {
    const { playerId } = await response.json();
    startMultiplayerGame(roomCode, playerName, playerId);
  }
}
```

### Fetching Room Status (Backend)

```typescript
async function getRoomInfo(roomId: string) {
  const response = await fetch("/api/rooms", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "GET_ROOM",
      roomId: roomId
    })
  });

  return await response.json();
}
```

## 🎓 Learning Resources

- **Multiplayer Architecture**: Study how player state is managed across multiple clients
- **API Design**: Learn RESTful API patterns for game operations
- **React State Management**: See useState patterns for complex game state
- **TypeScript Interfaces**: Understand game data structures and type safety
- **Real-Time Communication**: Foundation for future Socket.IO integration

## 📞 Support

For issues or feature requests, please:
1. Check the troubleshooting section above
2. Review the code comments in the multiplayer components
3. Ensure all dependencies are installed (`npm install`)
4. Verify server is running (`npm run dev`)

---

**Happy Competing! 🎮**
