export interface Player {
  id: string;
  name: string;
  score: number;
  answered: boolean;
  correctAnswer?: boolean;
}

export interface GameRoom {
  id: string;
  name: string;
  category: string;
  players: Player[];
  maxPlayers: number;
  currentCardIndex: number;
  totalCards: number;
  gameStatus: "WAITING" | "IN_PROGRESS" | "FINISHED";
  createdAt: Date;
}

export interface GameMessage {
  type:
    | "ROOM_CREATED"
    | "PLAYER_JOINED"
    | "PLAYER_LEFT"
    | "GAME_STARTED"
    | "CARD_FLIPPED"
    | "ANSWER_SUBMITTED"
    | "CARD_CHANGED"
    | "GAME_ENDED";
  roomId: string;
  playerId?: string;
  playerName?: string;
  data?: Record<string, unknown>;
}
