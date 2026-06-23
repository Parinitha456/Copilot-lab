import express from "express";
import http from "http";
import { Server as IOServer, Socket } from "socket.io";
import { GameManager, RoomState } from "./game";

const app = express();
const server = http.createServer(app);
const io = new IOServer(server);

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;

// Serve static client files from ../client/
app.use(express.static(__dirname + "/../../client"));

const gm = new GameManager();

io.on("connection", (socket: Socket) => {
  console.log("conn:", socket.id);

  socket.on("create_room", (cb: (roomId: string) => void) => {
    const roomId = gm.createRoom();
    console.log("room created", roomId);
    cb(roomId);
  });

  socket.on("join_room", (data: { roomId: string; name: string }, cb: (res: { ok: boolean; error?: string; color?: number; state?: RoomState }) => void) => {
    const { roomId, name } = data;
    const room = gm.getRoom(roomId);
    if (!room) {
      cb({ ok: false, error: "room not found" });
      return;
    }
    const color = room.addPlayer(socket.id, name);
    if (color === null) {
      cb({ ok: false, error: "room full" });
      return;
    }
    socket.join(roomId);
    // Attach socket->room mapping
    (socket as any).roomId = roomId;
    (socket as any).playerColor = color;
    io.to(roomId).emit("room_update", room.getState());
    cb({ ok: true, color, state: room.getState() });
  });

  socket.on("roll_dice", (_data, cb: (res: { ok: boolean; error?: string; dice?: number; possibleMoves?: number[] }) => void) => {
    const roomId = (socket as any).roomId as string | undefined;
    if (!roomId) {
      cb({ ok: false, error: "not in a room" });
      return;
    }
    const room = gm.getRoom(roomId)!;
    const pcolor = (socket as any).playerColor as number;
    const result = room.rollDice(pcolor);
    if (!result.ok) {
      cb({ ok: false, error: result.error });
      return;
    }
    io.to(roomId).emit("room_update", room.getState());
    cb({ ok: true, dice: result.dice, possibleMoves: result.possibleMoves });
  });

  socket.on("move_token", (data: { tokenIndex: number }, cb: (res: { ok: boolean; error?: string }) => void) => {
    const roomId = (socket as any).roomId as string | undefined;
    if (!roomId) {
      cb({ ok: false, error: "not in a room" });
      return;
    }
    const room = gm.getRoom(roomId)!;
    const pcolor = (socket as any).playerColor as number;
    const res = room.moveToken(pcolor, data.tokenIndex);
    io.to(roomId).emit("room_update", room.getState());
    if (res.ok && room.state.gameOver) {
      io.to(roomId).emit("game_over", { winner: res.winnerColor });
    }
    cb(res);
  });

  socket.on("disconnect", () => {
    const roomId = (socket as any).roomId as string | undefined;
    if (roomId) {
      const room = gm.getRoom(roomId);
      if (room) {
        room.removePlayer(socket.id);
        io.to(roomId).emit("room_update", room.getState());
      }
    }
  });
});

server.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
