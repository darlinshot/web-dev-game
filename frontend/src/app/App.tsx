import { useState } from "react"
import { Game } from "./screens/Game"
import { LevelEditor } from "./editor/LevelEditor"

function getInitialMode(): "game" | "editor" {
  if (typeof window === "undefined") return "game"
  const params = new URLSearchParams(window.location.search)
  return params.get("editor") === "1" ? "editor" : "game"
}

function App() {
  const [mode, setMode] = useState<"game" | "editor">(getInitialMode)

  const openEditor = () => {
    const url = new URL(window.location.href)
    url.searchParams.set("editor", "1")
    window.history.pushState({}, "", url)
    setMode("editor")
  }

  const openGame = () => {
    const url = new URL(window.location.href)
    url.searchParams.delete("editor")
    window.history.pushState({}, "", url)
    setMode("game")
  }

  if (mode === "editor") {
    return (
      <div>
        <button
          onClick={openGame}
          style={{ position: "fixed", top: 10, right: 340, zIndex: 30, background: "#232323", color: "#ddd", border: "1px solid #444", padding: "6px 10px", cursor: "pointer", font: "12px ui-monospace, monospace" }}
        >
          Back to Game
        </button>
        <LevelEditor />
      </div>
    )
  }

  return (
    <div>
      <button
        onClick={openEditor}
        style={{ position: "fixed", top: 10, right: 10, zIndex: 30, background: "rgba(20,20,20,0.75)", color: "#d8c7a0", border: "1px solid #555", padding: "6px 10px", cursor: "pointer", font: "12px ui-monospace, monospace" }}
      >
        Level Editor
      </button>
      <Game />
    </div>
  )
}

export default App
