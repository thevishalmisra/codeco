const express = require("express");
const app = express();
const http = require("http");
const { Server } = require("socket.io");
const ACTIONS = require("./Action");
const cors = require("cors");
const axios = require("axios");
const Y = require("yjs");
const server = http.createServer(app);
require("dotenv").config();

const languageConfig = {
  python3: { versionIndex: "3" },
  java: { versionIndex: "3" },
  cpp: { versionIndex: "4" },
  nodejs: { versionIndex: "3" },
  c: { versionIndex: "4" },
  ruby: { versionIndex: "3" },
  go: { versionIndex: "3" },
  scala: { versionIndex: "3" },
  bash: { versionIndex: "3" },
  sql: { versionIndex: "3" },
  pascal: { versionIndex: "2" },
  csharp: { versionIndex: "3" },
  php: { versionIndex: "3" },
  swift: { versionIndex: "3" },
  rust: { versionIndex: "3" },
  r: { versionIndex: "3" },
};

// Enable CORS
app.use(cors());

// Parse JSON bodies
app.use(express.json());

const io = new Server(server, {
  cors: {
    origin: ["http://localhost:3000", "http://localhost:3001"],
    methods: ["GET", "POST"],
  },
});

const roomCodeMap = new Map();
const roomDocuments = new Map();
const collaboratorColors = ["#7913ed", "#0454f4", "#087f5b", "#c04428", "#b12686", "#8a5a00"];

const roomChannel = (roomId) => `room:${roomId}`;
const isRoomId = (roomId) => typeof roomId === "string" && roomId.trim().length > 0;
const getAllConnectedClients = (channel) =>
  Array.from(io.sockets.adapter.rooms.get(channel) || [], (socketId) => ({
    socketId,
    username: io.sockets.sockets.get(socketId)?.data.username,
    color: io.sockets.sockets.get(socketId)?.data.color,
  }));

const isCursorPosition = (position) =>
  Number.isInteger(position?.line) && position.line >= 0 &&
  Number.isInteger(position.ch) && position.ch >= 0;

io.on("connection", (socket) => {
  socket.on(ACTIONS.JOIN, (payload) => {
    const { roomId, username, initialCode } = payload ?? {};
    const displayName = typeof username === "string" ? username.trim() : "";
    if (!isRoomId(roomId) || !displayName) {
      socket.emit(ACTIONS.JOIN_ERROR, { error: "Enter a room ID and username." });
      return;
    }
    const channel = roomChannel(roomId);
    const normalizedUsername = displayName.toLowerCase();
    const duplicateUser = getAllConnectedClients(channel).some(
      (client) => client.socketId !== socket.id && client.username?.toLowerCase() === normalizedUsername
    );
    if (duplicateUser) {
      socket.emit(ACTIONS.JOIN_ERROR, {
        error: "This username is already active in the room. Choose another username.",
      });
      return;
    }
    socket.data.username = displayName;
    const usedColors = new Set(getAllConnectedClients(channel).map((client) => client.color));
    socket.data.color = collaboratorColors.find((color) => !usedColors.has(color)) || collaboratorColors[getAllConnectedClients(channel).length % collaboratorColors.length];
    socket.join(channel);
    if (!roomDocuments.has(roomId)) {
      const doc = new Y.Doc();
      if (typeof initialCode === "string" && initialCode) doc.getText("code").insert(0, initialCode);
      roomDocuments.set(roomId, doc);
    }
    if (!roomCodeMap.has(roomId) && typeof initialCode === "string") {
      roomCodeMap.set(roomId, initialCode);
    }
    const clients = getAllConnectedClients(channel);
    // notify that new user join
    clients.forEach(({ socketId }) => {
      io.to(socketId).emit(ACTIONS.JOINED, {
        clients,
        username: displayName,
        socketId: socket.id,
      });
    });
    socket.emit("document-sync", { update: Y.encodeStateAsUpdate(roomDocuments.get(roomId)) });

    const savedCode = roomCodeMap.get(roomId);
    if (savedCode !== undefined) {
      io.to(socket.id).emit(ACTIONS.CODE_CHANGE, { code: savedCode });
    }
  });

  socket.on("document-update", ({ roomId, update } = {}) => {
    if (!isRoomId(roomId) || !socket.rooms.has(roomChannel(roomId)) || !roomDocuments.has(roomId)) return;
    if (!(update instanceof Uint8Array) && !Buffer.isBuffer(update)) return;
    if (update.length > 1000000) return;
    try {
      const doc = roomDocuments.get(roomId);
      Y.applyUpdate(doc, new Uint8Array(update));
      roomCodeMap.set(roomId, doc.getText("code").toString());
      socket.to(roomChannel(roomId)).emit("document-update", { update });
    } catch { socket.emit("document-error", "Could not synchronize the edit."); }
  });

  // sync the code
  socket.on(ACTIONS.CODE_CHANGE, (payload) => {
    const { roomId, code } = payload ?? {};
    if (!isRoomId(roomId) || typeof code !== "string" || !socket.rooms.has(roomChannel(roomId))) {
      return;
    }
    roomCodeMap.set(roomId, code);
    socket.to(roomChannel(roomId)).emit(ACTIONS.CODE_CHANGE, { code });
  });

  socket.on(ACTIONS.CURSOR_CHANGE, (payload) => {
    const { roomId, cursor } = payload ?? {};
    if (!isRoomId(roomId) || !socket.rooms.has(roomChannel(roomId)) ||
        !isCursorPosition(cursor?.from) || !isCursorPosition(cursor?.to) ||
        typeof cursor.color !== "string" || !/^#[a-f0-9]{6}$/i.test(cursor.color)) {
      return;
    }
    socket.to(roomChannel(roomId)).emit(ACTIONS.CURSOR_CHANGE, {
      socketId: socket.id,
      username: socket.data.username,
      cursor: { from: cursor.from, to: cursor.to, color: socket.data.color },
    });
  });
  socket.on(ACTIONS.SYNC_CODE, (payload) => {
    const { socketId, code } = payload ?? {};
    const peer = io.sockets.sockets.get(socketId);
    if (typeof code === "string" && peer && peer !== socket &&
        [...socket.rooms].some((channel) => channel !== socket.id && peer.rooms.has(channel))) {
      peer.emit(ACTIONS.CODE_CHANGE, { code });
    }
  });

  socket.on("disconnecting", () => {
    for (const channel of socket.rooms) {
      if (channel === socket.id) continue;
      socket.to(channel).emit(ACTIONS.DISCONNECTED, {
        socketId: socket.id,
        username: socket.data.username,
      });
    }
  });
});

app.post("/compile", async (req, res) => {
  const { code, language, stdin = "" } = req.body ?? {};

  if (typeof language !== "string" || !Object.hasOwn(languageConfig, language)) {
    return res.status(400).json({ error: "Unsupported language selected" });
  }
  if (typeof code !== "string" || typeof stdin !== "string") {
    return res.status(400).json({ error: "Code and standard input must be strings" });
  }

  if (!process.env.JDOODLE_CLIENT_ID || !process.env.JDOODLE_CLIENT_SECRET) {
    return res.status(500).json({
      error:
        "Compiler is not configured. Add JDOODLE_CLIENT_ID and JDOODLE_CLIENT_SECRET to server/.env, then restart the server.",
    });
  }

  try {
    const response = await axios.post("https://api.jdoodle.com/v1/execute", {
      script: code,
      language,
      versionIndex: languageConfig[language].versionIndex,
      stdin,
      clientId: process.env.JDOODLE_CLIENT_ID,
      clientSecret: process.env.JDOODLE_CLIENT_SECRET,
    });

    res.json(response.data);
  } catch (error) {
    console.error("JDoodle compilation failed:", error.response?.status ?? error.code ?? "Request failed");
    res.status(502).json({ error: "The code-compilation service rejected the request" });
  }
});

const port = Number(process.env.PORT?.trim() || "5000");
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  console.error("PORT must be an integer between 0 and 65535.");
  process.exitCode = 1;
} else {
  server.once("error", (error) => {
    if (error.code === "EADDRINUSE") {
      console.error(`Port ${port} is already in use. Stop the other server before running npm start again.`);
    } else {
      console.error(`Could not start the server: ${error.message}`);
    }
    process.exitCode = 1;
  });
  server.listen(port, () => console.log(`Server is running on port ${server.address().port}`));
}
