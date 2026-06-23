import express from "express";
import cors from "cors";
import fs from "fs";
import path from "path";
import { exec } from "child_process";

const app = express();

app.use(cors());
app.use(express.json());
app.get("/health", (_, res) => {
  res.json({ status: "Execution service running" });
});

app.post("/run", (req, res) => {
  const { code, language } = req.body;

  if (language !== "javascript") {
    return res.json({
      output: `${language} not supported yet`,
    });
  }

  const filePath = path.join(process.cwd(), "temp.js");
  fs.writeFileSync(filePath, code);

  const command = `${process.env.DOCKER_PATH || "docker"} run --rm --memory=50m --cpus=0.5 --network=none -v "${process.cwd()}:/app" node:20-alpine node /app/temp.js`;

  exec(command, { timeout: 5000 }, (error, stdout, stderr) => {
    if (error) {
      if ((error as any).killed) {
        return res.json({
          output: "Execution timed out (5s limit exceeded)"
        });
      }

      return res.json({
        output: stderr || error.message
      });
    }

    res.json({
      output: stdout || "No Output"
    });
  });
});

app.listen(4000, () => {
  console.log("Execution service running on port 4000");
});