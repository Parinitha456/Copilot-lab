export type Token = {
  // steps from start: -1 = off, 0..51 = on main track relative to player's start, 52..57 = home stretch, 57 = finished
  steps: number;
};

export type Player = {
  id: string; // socket id
  name: string;
  color: number; // 0..3
  tokens: Token[]; // length 4
};

export type RoomState = {
  roomId: string;
  players: { name: string; color: number }[];
  turnColor: number | null;
  lastDice: number | null;
  gameOver: boolean;
  winners?: number[];
  playersRaw?: Player[]; // for debugging clients
};

function makeId(n = 6) {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let s = "";
  for (let i = 0; i < n; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

export class Game {
  roomId: string;
  players: Player[] = [];
  turnIndex: number = 0; // index in players array (whose turn)
  lastDice: number | null = null;
  gameOver = false;
  winners: number[] = [];

  constructor(roomId: string) {
    this.roomId = roomId;
  }

  addPlayer(socketId: string, name: string): number | null {
    if (this.players.length >= 4) return null;
    const color = this.players.length; // assign 0..3
    const p: Player = {
      id: socketId,
      name,
      color,
      tokens: [{ steps: -1 }, { steps: -1 }, { steps: -1 }, { steps: -1 }],
    };
    this.players.push(p);
    return color;
  }

  removePlayer(socketId: string) {
    const idx = this.players.findIndex((p) => p.id === socketId);
    if (idx >= 0) {
      this.players.splice(idx, 1);
      if (this.turnIndex >= this.players.length) this.turnIndex = 0;
    }
  }

  getState(): RoomState {
    return {
      roomId: this.roomId,
      players: this.players.map((p) => ({ name: p.name, color: p.color })),
      turnColor: this.players.length > 0 ? this.players[this.turnIndex].color : null,
      lastDice: this.lastDice,
      gameOver: this.gameOver,
      winners: this.winners,
      playersRaw: this.players,
    };
  }

  // helper: find player by color
  findPlayerByColor(color: number) {
    return this.players.find((p) => p.color === color) || null;
  }

  rollDice(requestingColor: number): { ok: boolean; error?: string; dice?: number; possibleMoves?: number[] } {
    if (this.gameOver) return { ok: false, error: "game over" };
    const current = this.players[this.turnIndex];
    if (!current || current.color !== requestingColor) return { ok: false, error: "not your turn" };
    const dice = Math.floor(Math.random() * 6) + 1;
    this.lastDice = dice;

    // compute possible moves for this player with this dice
    const moves: number[] = [];
    for (let i = 0; i < 4; i++) {
      const token = current.tokens[i];
      if (token.steps === -1) {
        if (dice === 6) {
          moves.push(i); // can enter
        }
      } else if (token.steps >= 0 && token.steps < 57) {
        if (token.steps + dice <= 57) {
          moves.push(i);
        }
      }
    }

    // if no possible moves and dice !=6, advance turn
    if (moves.length === 0 && dice !== 6) {
      this.advanceTurn();
    }
    // if no moves and dice==6: stays same turn but no move possible

    return { ok: true, dice, possibleMoves: moves };
  }

  moveToken(requestingColor: number, tokenIndex: number): { ok: boolean; error?: string; winnerColor?: number } {
    if (this.gameOver) return { ok: false, error: "game over" };
    const current = this.players[this.turnIndex];
    if (!current || current.color !== requestingColor) return { ok: false, error: "not your turn" };
    const dice = this.lastDice;
    if (!dice) return { ok: false, error: "roll first" };
    const token = current.tokens[tokenIndex];
    if (!token) return { ok: false, error: "invalid token" };

    // validate move
    if (token.steps === -1) {
      if (dice !== 6) return { ok: false, error: "need a 6 to enter" };
      token.steps = 0;
    } else {
      if (token.steps + dice > 57) return { ok: false, error: "cannot move beyond finish" };
      token.steps += dice;
    }

    // if moved into main track (0..51), compute absolute position and perform capture
    if (token.steps >= 0 && token.steps <= 51) {
      const abs = this.absolutePos(current.color, token.steps);
      // iterate other players' tokens
      for (const p of this.players) {
        if (p.color === current.color) continue;
        for (const opToken of p.tokens) {
          if (opToken.steps >= 0 && opToken.steps <= 51) {
            const oabs = this.absolutePos(p.color, opToken.steps);
            if (oabs === abs) {
              // capture: send opponent token home
              opToken.steps = -1;
            }
          }
        }
      }
    }

    // check if this token finished
    if (token.steps === 57) {
      // mark finished; check player finished all tokens
      const allFinished = current.tokens.every((t) => t.steps === 57);
      if (allFinished) {
        this.gameOver = true;
        this.winners.push(current.color);
        return { ok: true, winnerColor: current.color };
      }
    }

    // turn advances unless dice was 6 (extra turn)
    if (dice !== 6) {
      this.advanceTurn();
    } else {
      // same player keeps turn; but reset lastDice to null so they must roll again
    }
    this.lastDice = null;
    return { ok: true };
  }

  absolutePos(color: number, stepsFromStart: number) {
    // compute absolute position on the 0..51 main track for steps 0..51 relative to player's start offset
    const offsets = [0, 13, 26, 39];
    const start = offsets[color % 4];
    return (start + stepsFromStart) % 52;
  }

  advanceTurn() {
    if (this.players.length === 0) return;
    this.turnIndex = (this.turnIndex + 1) % this.players.length;
    this.lastDice = null;
  }
}

export class GameManager {
  rooms: Map<string, Game> = new Map();

  createRoom() {
    let id = makeId(6);
    while (this.rooms.has(id)) id = makeId(6);
    const g = new Game(id);
    this.rooms.set(id, g);
    return id;
  }

  getRoom(roomId: string) {
    return this.rooms.get(roomId) || null;
  }
}
