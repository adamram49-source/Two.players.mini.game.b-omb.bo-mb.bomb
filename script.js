import { ref, set, get, onValue, update }
from "https://www.gstatic.com/firebasejs/12.8.0/firebase-database.js";

const db = window.firebaseDB;

let gameCode = "";
let playerId = "";
let gameRef = null;

document.getElementById("createBtn").onclick = createGame;
document.getElementById("joinBtn").onclick = joinGame;
document.getElementById("saveNameBtn").onclick = saveName;

function generateCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

/* יצירת משחק */
async function createGame() {
  gameCode = generateCode();
  playerId = "p1";
  gameRef = ref(db, "games/" + gameCode);

  await set(gameRef, {
    players: { p1: true },
    phase: "waiting"
  });

  document.getElementById("status").innerText =
    `קוד המשחק: ${gameCode}\nממתין לשחקן נוסף...`;

  listen();
}

/* הצטרפות */
async function joinGame() {
  const code = document.getElementById("codeInput").value.trim().toUpperCase();
  if (!code) return;

  gameCode = code;
  playerId = "p2";
  gameRef = ref(db, "games/" + gameCode);

  const snap = await get(gameRef);
  if (!snap.exists()) {
    alert("קוד לא קיים");
    return;
  }

  await update(gameRef, {
    "players/p2": true,
    phase: "names"
  });

  listen();
}

/* האזנה */
function listen() {
  onValue(gameRef, snap => {
    const data = snap.val();
    if (!data) return;

    if (data.phase === "chooseBombs") startBombPhase(data);
    if (data.phase === "battle") startBattle(data);
  });
}

/* ===== מעבר אוטומטי לקרב אחרי פצצות ===== */
async function startBombPhase(data) {
  const bombs = data.bombs || {};
  if (bombs.p1?.length === 3 && bombs.p2?.length === 3) {
    await update(gameRef, {
      phase: "battle",
      turn: "p1",
      hearts: { p1: 3, p2: 3 },
      opened: []
    });
  }
}

/* ===== שלב הקרב ===== */
function startBattle(data) {
  document.getElementById("home").classList.add("hidden");
  document.getElementById("nameScreen").classList.add("hidden");
  document.getElementById("board").classList.remove("hidden");
  document.getElementById("hearts").classList.remove("hidden");

  const names = data.names || {};
  const hearts = data.hearts || { p1: 3, p2: 3 };
  const turn = data.turn;

  document.getElementById("status").innerText =
    `תור ${names[turn]} לבחור עיגול של האויב`;

  document.getElementById("hearts").innerText =
    `${names.p1}: ${"❤️".repeat(hearts.p1)} | ${names.p2}: ${"❤️".repeat(hearts.p2)}`;

  drawBattleBoard(data);
}

/* ציור לוח קרב */
function drawBattleBoard(data) {
  const board = document.getElementById("board");
  board.innerHTML = "";

  const opened = data.opened || [];
  const enemyBombs = data.bombs?.[playerId === "p1" ? "p2" : "p1"] || [];

  for (let i = 0; i < 18; i++) {
    const div = document.createElement("div");
    div.className = "circle";

    if (opened.includes(i)) {
      div.style.visibility = "hidden";
    } else {
      const isEnemySide = playerId === "p1" ? i >= 9 : i < 9;
      const myTurn = data.turn === playerId;

      if (isEnemySide && myTurn) {
        div.onclick = () => attack(i, enemyBombs, data);
      }
    }

    board.appendChild(div);
  }
}

/* תקיפה */
async function attack(index, enemyBombs, data) {
  const myHeartsKey = playerId;
  const newOpened = [...(data.opened || []), index];

  let newHearts = { ...data.hearts };
  let text = "SAVE!!!";

  if (enemyBombs.includes(index)) {
    newHearts[myHeartsKey]--;
    text = "BOOM!!!";
  }

  alert(text);

  const nextTurn = playerId === "p1" ? "p2" : "p1";

  if (newHearts.p1 <= 0 || newHearts.p2 <= 0) {
    await update(gameRef, {
      phase: "end",
      winner: newHearts.p1 <= 0 ? "p2" : "p1",
      opened: newOpened,
      hearts: newHearts
    });
  } else {
    await update(gameRef, {
      opened: newOpened,
      hearts: newHearts,
      turn: nextTurn
    });
  }
}
