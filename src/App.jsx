import { useState } from "react";
import "./App.css";

function App() {
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState(null);

  const startCapturing = () => {
    setError(null);
    chrome.runtime.sendMessage(
      { type: "GET_TAB_CAPTURE_STREAM_ID" },
      (response) => {
        if (chrome.runtime.lastError) {
          setError(chrome.runtime.lastError.message);
          return;
        }
        if (response && response.success) {
          setCapturing(true);
        } else {
          setError((response && response.error) || "Failed to start capturing");
        }
      },
    );
  };

  return (
    <div style={{ padding: "20px", textAlign: "center", width: "300px" }}>
      <h2>LingoHands</h2>
      <p style={{ fontSize: "13px", color: "#ccc", marginBottom: "20px" }}>
        Click below to securely enable STT audio stream capturing for Google
        Meet (TabCapture).
      </p>

      {error && (
        <div
          style={{ color: "#EF4444", fontSize: "12px", marginBottom: "10px" }}
        >
          {error}
        </div>
      )}

      <button
        onClick={startCapturing}
        disabled={capturing}
        style={{
          backgroundColor: capturing ? "#10B981" : "#3B82F6",
          color: "white",
          border: "none",
          padding: "12px 15px",
          borderRadius: "8px",
          cursor: capturing ? "default" : "pointer",
          fontWeight: "bold",
          width: "100%",
          fontSize: "15px",
        }}
      >
        {capturing ? "Capturing Audio Securely..." : "Start Capturing"}
      </button>
    </div>
  );
}

export default App;
