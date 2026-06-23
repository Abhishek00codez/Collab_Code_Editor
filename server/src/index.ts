import http from "http";
import { Server } from "socket.io";
import { app } from "./app";
import redisClient from "./lib/redis";
import prisma from "./lib/prisma";

const PORT = 3000;
const server = http.createServer(app);

const socketRoomMap = new Map<string, string>();

const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"],
  },
});

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  socket.on("cursor-move", ({ roomId, position }) => {

    socket.to(roomId).emit("receive-cursor", {
      socketId: socket.id,
      position,
    });
  });

  socket.on("join-room", async (roomId) => {
    socket.join(roomId);
    socketRoomMap.set(socket.id, roomId);

    // Save room in Postgres if it doesn't exist
  const roomExists = await prisma.room.findUnique({
    where: {
      id: roomId,
    },
  });

  if (!roomExists) {
    await prisma.room.create({
      data: {
        id: roomId,
        visibility: "public",
      },
    });

    console.log("Room saved in Postgres");
  }


    const key = `room:${roomId}`;

    const exists = await redisClient.exists(key);

    const savedCode = await redisClient.hGet(key, "code");
    const savedLanguage = await redisClient.hGet(key, "language");

    if (savedCode) {
      socket.emit("receive-code", savedCode);
    }

    if (savedLanguage) {
      socket.emit("receive-language", savedLanguage);
    }

    if (!exists) {
      await redisClient.hSet(key, {
        users: 1,
      });

      await redisClient.expire(key, 3600);
    } else {
      await redisClient.hIncrBy(key, "users", 1);
    }

    const users = await redisClient.hGet(key, "users");

    console.log(`Room ${roomId} has ${users} users`);
  });

  socket.on("code-change", async ({ roomId, code }) => {
    socket.to(roomId).emit("receive-code", code);

    const key = `room:${roomId}`;
    await redisClient.hSet(key, {
      code,
    });
  });

  socket.on("language-change", async ({ roomId, language }) => {
    socket.to(roomId).emit("receive-language", language);

    const key = `room:${roomId}`;
    await redisClient.hSet(key, {
      language,
    });
  });

  socket.on("disconnect", async () => {
    console.log("User disconnected:", socket.id);

    const roomId = socketRoomMap.get(socket.id);

    if (roomId) {
      const key = `room:${roomId}`;

      await redisClient.hIncrBy(key, "users", -1);

      const users = await redisClient.hGet(key, "users");

      console.log(`Room ${roomId} has ${users} users`);

      if (users === "0") {
        await redisClient.del(key);
        console.log(`Room ${roomId} deleted`);
      }

      socketRoomMap.delete(socket.id);
    }
  });
});

async function startServer() {
  await redisClient.connect();

  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();