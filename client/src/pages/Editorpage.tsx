import { useState, useEffect, useRef } from "react";
import Editor from "@monaco-editor/react";
import { socket } from "../socket";
import "../App.css";

function EditorPage() {
  const [code, setCode] = useState("// Start coding...");
  const [language, setLanguage] = useState("javascript");
  const [output, setOutput] = useState("Output will appear here...");
  const [roomId, setRoomId] = useState("");
  const [joined, setJoined] = useState(false);
  const [running, setRunning] = useState(false);
  const [remoteCursor, setRemoteCursor] = useState<any>(null);
  const editorRef = useRef<any>(null);
  const roomIdRef = useRef<string>("");
  const decorationIdsRef = useRef<string[]>([]);

  useEffect(() => {
    socket.on("receive-cursor", (data) => {
      console.log("Remote cursor:", data);

      if (!editorRef.current) return;

      const monaco = (window as any).monaco;
      if (!monaco) return;

      decorationIdsRef.current = editorRef.current.deltaDecorations(
        decorationIdsRef.current,
        [
          {
            range: new monaco.Range(
              data.position.lineNumber,
              data.position.column,
              data.position.lineNumber,
              data.position.column + 1
            ),
            options: {
              className: "remote-cursor",
            },
          },
        ]
      );
    });
    socket.on("receive-code", (newCode) => {
      setCode(newCode);
    });

    socket.on("receive-language", (newLanguage) => {
      setLanguage(newLanguage);
    });

    return () => {
      socket.off("receive-code");
      socket.off("receive-language");
      socket.off("receive-cursor");
    };
  }, []);

  const runCode = async () => {
    setRunning(true);
    setOutput("Running code...");

    try {
      const response = await fetch("http://localhost:3000/execute", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          language,
          code,
        }),
      });

      const data = await response.json();
      setOutput(data.output);
    } catch (error) {
      setOutput("Error connecting to backend");
    } finally {
      setRunning(false);
    }
  };

  const createRoom = () => {
    const id = Math.random().toString(36).substring(2, 8);
    setRoomId(id);
  };

  const joinRoom = () => {
    if (!roomId.trim()) return;

    roomIdRef.current = roomId;
    socket.emit("join-room", roomId);
    setJoined(true);
  };

  if (!joined) {
    return (
      <div style={{ padding: "40px" }}>
        <h1>Join Room</h1>

        <button onClick={createRoom}>Create Room</button>

        <br /><br />

        <input
          value={roomId}
          onChange={(e) => setRoomId(e.target.value)}
          placeholder="Enter Room ID"
        />

        <button onClick={joinRoom}>Join Room</button>
      </div>
    );
  }

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column" }}>
      {/* Toolbar */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "12px 20px",
          background: "#1e1e1e",
          color: "white",
        }}
      >
        <h2>Collab Editor</h2>

        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <span>Room: {roomId}</span>

          <select
            value={language}
            onChange={(e) => {
              const newLanguage = e.target.value;
              setLanguage(newLanguage);

              socket.emit("language-change", {
                roomId,
                language: newLanguage,
              });
            }}
          >
            <option value="javascript">JavaScript</option>
            <option value="python">Python</option>
            <option value="cpp">C++</option>
          </select>

          <button onClick={runCode} disabled={running}>
              {running ? "Running..." : "Run Code"}
          </button>
          <button
            onClick={() => {
              localStorage.removeItem("token");
              window.location.href = "/";
            }}
          >
            Logout
          </button>
        </div>
      </div>
        
      {/* Remote Cursor Info */}
      {remoteCursor && (
        <div style={{ padding: "10px", background: "#333", color: "white" }}>
          Remote Cursor: Line {remoteCursor.lineNumber}, Col {remoteCursor.column}
        </div>
      )}

      {/* Editor */}
      <div style={{ flex: 1 }}>
        <Editor
          height="100%"
          language={language}
          value={code}
          onMount={(editor) => {
            editorRef.current = editor;
            console.log("Editor mounted");

            editor.onDidChangeCursorPosition((e) => {
              console.log("My cursor:", e.position);

              socket.emit("cursor-move", {
                roomId: roomIdRef.current,
                position: e.position,
              });
            });
          }}
          onChange={(value) => {
            const updatedCode = value || "";
            setCode(updatedCode);

            socket.emit("code-change", {
              roomId: roomIdRef.current,
              code: updatedCode,
            });
          }}
        />
      </div>

      {/* Output Panel */}
      <div
        style={{
          height: "180px",
          background: "#0d1117",
          color: "#00ff88",
          padding: "15px",
          fontFamily: "monospace",
          overflow: "auto",
          borderTop: "2px solid #333",
        }}
      >
        <h3>Console Output</h3>
        <pre>{output}</pre>
      </div>
        <button
        onClick={() => {
          localStorage.removeItem("token");
          window.location.href = "/";
        }}
      >
        Logout
      </button>
    </div>
  );
}

export default EditorPage;