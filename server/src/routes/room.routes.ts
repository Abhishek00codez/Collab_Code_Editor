import express from "express";
import prisma from "../lib/prisma";
import { authMiddleware } from "../middleware/auth";

const router = express.Router();

router.post("/create", authMiddleware, async (req, res) => {
  try {
    const { roomId, visibility } = req.body;

    const user = (req as any).user;

    const room = await prisma.room.create({
      data: {
        id: roomId,
        visibility,
        ownerId: user.userId,
      },
    });

    res.json(room);
  } catch (error) {
    res.status(500).json({
      message: "Room creation failed",
    });
  }
});

export default router;