// SocketBridge lets non-socket code (the App Router /api/rooms handler)
// reach into the live Socket.IO server to broadcast events. Without this,
// the client has to poll for status changes — which is exactly the 500ms
// loop we're trying to kill.
//
// The Socket.IO server stashes its `io` instance here on init; route
// handlers read it back. The bridge lives on globalThis so Next.js HMR
// can't strand it.

import type { Server as IOServer } from "socket.io";

interface BridgeGlobal {
  __socketBridge?: SocketBridge;
}

export class SocketBridge {
  private io: IOServer | null = null;
  // Buffered emits queued while the socket server hasn't initialized yet
  // (e.g., a CREATE that happens before any client opens a socket).
  // Bounded to prevent unbounded growth on a misconfigured deployment.
  private pending: Array<() => void> = [];
  private static readonly PENDING_CAP = 256;

  attach(io: IOServer): void {
    this.io = io;
    const drain = this.pending.splice(0);
    for (const emit of drain) {
      try { emit(); } catch { /* swallow — best-effort */ }
    }
  }

  detach(): void {
    this.io = null;
  }

  hasIO(): boolean {
    return this.io !== null;
  }

  emitToRoom(roomId: string, event: string, payload: unknown): void {
    if (this.io) {
      this.io.to(roomId).emit(event, payload);
      return;
    }
    if (this.pending.length >= SocketBridge.PENDING_CAP) {
      this.pending.shift();
    }
    this.pending.push(() => {
      this.io?.to(roomId).emit(event, payload);
    });
  }
}

const g = globalThis as unknown as BridgeGlobal;
export const socketBridge: SocketBridge = g.__socketBridge ?? (g.__socketBridge = new SocketBridge());
