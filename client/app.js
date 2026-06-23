const socket = io();

let myColor = null;
let myRoom = null;
let state = null;

function logLine(s) {
  const p = document.getElementById("log");
  p.textContent = new Date().toLocaleTimeString() + " - " + s + "\n" + p.textContent;
}

document.getElementById("createBtn").onclick = () => {
  socket.emit("create_room", (roomId) => {
    document.getElementById("roomId").value = roomId;
    logLine("Created room " + roomId);
  });
};

document.getElementById("joinBtn").onclick = () => {
  const roomId = document.getElementById("roomId").value.trim();
  const name = document.getElementById("name").value.trim() || "Player";
  if (!roomId) return alert("room id required");
  socket.emit("join_room", { roomId, name }, (res) => {
    if (!res.ok) return alert(res.error || "join failed");
    myColor = res.color;
    myRoom = roomId;
    state = res.state;
    document.getElementById("board").style.display = "grid";
    logLine("Joined room " + roomId + " as color " + myColor);
    renderState();
  });
};

document.getElementById("rollBtn").onclick = () => {
  socket.emit("roll_dice", null, (res) => {
    if (!res.ok) {
      alert(res.error || "roll failed");
      return;
    }
    logLine("Rolled dice: " + res.dice);
    renderPossibleMoves(res.possibleMoves, res.dice);
  });
};

socket.on("room_update", (st) => {
  state = st;
  renderState();
});

socket.on("game_over", (data) => {
  logLine("Game over! Winner color: " + data.winner);
  alert("Game over! Winner color: " + data.winner);
});

function renderState() {
  if (!state) return;
  document.getElementById("turnColor").textContent = state.turnColor === null ? "-" : state.turnColor;
  document.getElementById("lastDice").textContent = state.lastDice === null ? "-" : state.lastDice;
  const playersDiv = document.getElementById("players");
  playersDiv.innerHTML = "";
  state.players.forEach((p) => {
    const d = document.createElement("div");
    d.className = "player";
    if (p.color === myColor) d.classList.add("my");
    d.innerHTML = `<span class="token c${p.color}"> ${p.color} </span> ${p.name}`;
    playersDiv.appendChild(d);
  });

  // tokens: show raw playersRaw tokens (debug view)
  const tokensDiv = document.getElementById("tokens");
  tokensDiv.innerHTML = "";
  if (state.playersRaw) {
    state.playersRaw.forEach((p) => {
      const row = document.createElement("div");
      row.innerHTML = `<strong><span class="token c${p.color}">${p.color}</span> ${p.name}</strong>: `;
      p.tokens.forEach((t, idx) => {
        const span = document.createElement("span");
        span.className = "token c" + p.color;
        span.textContent = `#${idx}:${t.steps}`;
        row.appendChild(span);
      });
      tokensDiv.appendChild(row);
    });
  }
}

function renderPossibleMoves(possibleMoves, dice) {
  const pm = document.getElementById("possibleMoves");
  pm.innerHTML = "";
  if (!possibleMoves || possibleMoves.length === 0) {
    pm.textContent = "No possible moves.";
    return;
  }
  pm.textContent = "Possible moves (dice=" + dice + "): ";
  possibleMoves.forEach((tokenIdx) => {
    const b = document.createElement("button");
    b.textContent = "Move token " + tokenIdx;
    b.onclick = () => {
      socket.emit("move_token", { tokenIndex: tokenIdx }, (res) => {
        if (!res.ok) {
          alert(res.error || "move failed");
          return;
        }
        logLine("Moved token " + tokenIdx);
      });
    };
    pm.appendChild(b);
  });
}
