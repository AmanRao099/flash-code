// RoomStateManager is the RAM-authoritative store for in-flight game state.
// It replaces the bare `activeRooms` Map in the Socket.IO handler with:
//
//  1. Hydration on first access — if a room appears after a restart, we
//     repopulate from the durable repository instead of treating it as a
//     ghost. This makes restarts non-fatal to live games.
//
//  2. Single-writer-per-room — every mutation goes through `mutate()` which
//     serializes on the per-room key. Eliminates intra-room races without
//     introducing cross-room contention.
//
//  3. Explicit lifecycle — `evictAfterGrace` defers cleanup so a 1-second
//     mobile-network blip doesn't drop a player from the roster.
//
// IMPORTANT: in-flight scores are deliberately NOT persisted on every
// mutation. That matches the prior Postgres behavior (Player.score in the
// DB was never updated mid-game) and avoids hammering disk on every answer.
// On phase transitions (LOBBY → IN_PROGRESS → FINISHED) we DO persist.

import type { IGameRoomRepository, IPlayerRepository } from "../repositories/interfaces";
import type { Player } from "../repositories/types";
import { LockManager } from "../engine";

export interface ActivePlayer {
  id: string;
  name: string;
  score: number;             // derived: count of correct entries in answeredCards
  answered: boolean;         // true once the player has answered at least one card
  // Per-card answer tracking. Keyed by card id (Int from the flashcard
  // record). The server uses this for two things:
  //   1. Idempotency — re-emits for the same (player, card) are dropped,
  //      so a runaway client re-click can never double-score.
  //   2. Authoritative scoring — score = number of "correct" entries here.
  //      The client no longer computes its own score.
  answeredCards: Record<number, "correct" | "wrong">;
}

export interface ActiveRoomState {
  roomId: string;
  creatorId: string | null;
  startedAt: Date | null;
  players: Record<string, ActivePlayer>;       // id → ActivePlayer
  pendingEviction: Map<string, NodeJS.Timeout>; // playerId → grace timer
}

export interface RoomStateManagerOptions {
  reconnectGraceMs?: number;
}

const DEFAULT_GRACE_MS = 30_000;

export class RoomStateManager {
  private rooms = new Map<string, ActiveRoomState>();
  private locks = new LockManager();
  private graceMs: number;

  constructor(
    private gameRoomRepo: IGameRoomRepository,
    private playerRepo: IPlayerRepository,
    opts: RoomStateManagerOptions = {}
  ) {
    this.graceMs = opts.reconnectGraceMs ?? DEFAULT_GRACE_MS;
  }

  // Ensure a room is in memory, hydrating from disk if needed. The hydration
  // happens under the room lock so two concurrent joins for an unhydrated
  // room don't both fetch + clobber each other.
  async ensureRoom(roomId: string): Promise<ActiveRoomState> {
    const existing = this.rooms.get(roomId);
    if (existing) return existing;
    return this.locks.withLock(`roomstate:${roomId}`, async () => {
      const again = this.rooms.get(roomId);
      if (again) return again;
      const persistent = await this.gameRoomRepo.findByIdWithPlayers(roomId);
      const state: ActiveRoomState = {
        roomId,
        creatorId: persistent?.creatorId ?? null,
        startedAt: null,
        players: {},
        pendingEviction: new Map(),
      };
      if (persistent) {
        for (const p of persistent.players) {
          state.players[p.id] = {
            id: p.id,
            name: p.name,
            score: 0,                  // ephemeral score, matches prior DB behavior
            answered: false,
            answeredCards: {},
          };
        }
      }
      this.rooms.set(roomId, state);
      return state;
    });
  }

  async mutate<T>(
    roomId: string,
    fn: (state: ActiveRoomState) => Promise<T> | T
  ): Promise<T> {
    const state = await this.ensureRoom(roomId);
    return this.locks.withLock(`roomstate:${roomId}`, () => Promise.resolve(fn(state)));
  }

  // Add or refresh a player. If they were pending eviction (just bounced
  // through a reconnect), cancel that timer.
  async addOrTouchPlayer(
    roomId: string,
    player: ActivePlayer,
    isCreator: boolean
  ): Promise<ActiveRoomState> {
    return this.mutate(roomId, (state) => {
      const pending = state.pendingEviction.get(player.id);
      if (pending) {
        clearTimeout(pending);
        state.pendingEviction.delete(player.id);
      }
      const existing = state.players[player.id];
      state.players[player.id] = existing
        ? { ...existing, name: player.name }          // preserve in-flight score + answeredCards on reconnect
        : { ...player, answeredCards: {} };
      if (isCreator) state.creatorId = player.id;
      return state;
    });
  }

  // Begin grace period eviction. Returns immediately; the timer fires on a
  // later tick. Reconnect within the grace window cancels eviction.
  async beginEviction(
    roomId: string,
    playerId: string,
    onEvict: (state: ActiveRoomState) => void
  ): Promise<void> {
    await this.mutate(roomId, (state) => {
      if (state.pendingEviction.has(playerId)) return;
      const timer = setTimeout(() => {
        void this.finalizeEviction(roomId, playerId, onEvict);
      }, this.graceMs);
      state.pendingEviction.set(playerId, timer);
    });
  }

  private async finalizeEviction(
    roomId: string,
    playerId: string,
    onEvict: (state: ActiveRoomState) => void
  ): Promise<void> {
    await this.mutate(roomId, (state) => {
      if (!state.pendingEviction.has(playerId)) return;
      state.pendingEviction.delete(playerId);
      if (state.players[playerId]) {
        delete state.players[playerId];
      }
      onEvict(state);
      if (Object.keys(state.players).length === 0) {
        this.rooms.delete(roomId);
      }
    });
  }

  // Record an answer for (playerId, cardId). Idempotent — the first answer
  // wins, all subsequent emits for the same pair are dropped. Returns
  // `true` if state changed, `false` if it was a no-op. The server is now
  // the score authority: score is derived as the number of "correct"
  // entries in `answeredCards`.
  async recordAnswer(
    roomId: string,
    playerId: string,
    cardId: number,
    isCorrect: boolean
  ): Promise<boolean> {
    let changed = false;
    await this.mutate(roomId, (state) => {
      const p = state.players[playerId];
      if (!p) return;
      if (p.answeredCards[cardId] !== undefined) return; // already answered this card
      p.answeredCards[cardId] = isCorrect ? "correct" : "wrong";
      let correctCount = 0;
      for (const v of Object.values(p.answeredCards)) {
        if (v === "correct") correctCount++;
      }
      p.score = correctCount;
      p.answered = true;
      changed = true;
    });
    return changed;
  }

  // Persist final scores when a game completes. Called from the
  // `game_finished` socket event. This is the ONLY mid/post-game write to
  // the player records — score remains ephemeral until then.
  async persistFinalScores(roomId: string): Promise<void> {
    const state = this.rooms.get(roomId);
    if (!state) return;
    for (const p of Object.values(state.players)) {
      try {
        await this.playerRepo.updateScore(p.id, p.score, p.answered);
      } catch (err) {
        // Player may have been deleted (e.g., room expired in parallel). Skip.
        // eslint-disable-next-line no-console
        console.warn(`[RoomState] persistFinalScores: skipping ${p.id}`, err);
      }
    }
  }

  // Snapshot for serialization to socket emits — strips internal fields.
  snapshotPlayers(roomId: string): ActivePlayer[] {
    const state = this.rooms.get(roomId);
    if (!state) return [];
    return Object.values(state.players);
  }

  snapshotCreator(roomId: string): string | null {
    return this.rooms.get(roomId)?.creatorId ?? null;
  }

  // Hard-remove a player (e.g., explicit `leave_room` — not a disconnect).
  // Returns the new player list for broadcast convenience.
  async removePlayerImmediate(roomId: string, playerId: string): Promise<ActivePlayer[]> {
    return this.mutate(roomId, (state) => {
      const pending = state.pendingEviction.get(playerId);
      if (pending) {
        clearTimeout(pending);
        state.pendingEviction.delete(playerId);
      }
      delete state.players[playerId];
      const list = Object.values(state.players);
      if (list.length === 0) this.rooms.delete(roomId);
      return list;
    });
  }

  // Hydrate a synthetic seed for a room we know exists but hasn't been
  // joined yet — used by START_GAME to ensure the room is materialized
  // before the socket event broadcast.
  async seedFromPersistent(roomId: string, players: Player[]): Promise<void> {
    await this.mutate(roomId, (state) => {
      for (const p of players) {
        if (!state.players[p.id]) {
          state.players[p.id] = {
            id: p.id,
            name: p.name,
            score: 0,
            answered: false,
            answeredCards: {},
          };
        }
      }
    });
  }
}
