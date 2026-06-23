import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.routes";
import { authMiddleware } from "./middleware/auth";
import roomRoutes from "./routes/room.routes";

const app = express();

app.use(cors());
app.use(express.json());
app.use("/auth", authRoutes);
app.use("/rooms", roomRoutes);

app.use("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/protected", authMiddleware, (req, res) => {
  res.json({
    message: "Protected route accessed",
    user: (req as any).user,
  });
});

app.post("/execute", async (req, res) => {
  const { code, language } = req.body;

  try {
    const response = await fetch("http://localhost:4000/run", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ code, language }),
    });

    const data = await response.json();
    res.json(data);
  } catch (error) {
    res.status(500).json({
      output: "Execution service unavailable",
    });
  }
});

export { app };