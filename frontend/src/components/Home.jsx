import { useNavigate } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import "./Home.css";

export default function Home() {
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [largeMode, setLargeMode] = useState(false);

  const pressTimer = useRef(null);

  const speak = (text) => {
    if (!voiceOn) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    window.speechSynthesis.speak(utterance);
  };
  const handlePressStart = () => {
    pressTimer.current = setTimeout(() => {
      speak("Opening features");
      navigate("/features");
    }, 600);
  };

  const handlePressEnd = () => {
    clearTimeout(pressTimer.current);
  };

  useEffect(() => {
    speak(voiceOn ? "Voice enabled" : "Voice disabled");
  }, [voiceOn]);

  useEffect(() => {
    speak(
      "Welcome to Vision AI. Smart assistance to help you navigate safely."
    );
  }, []);

  return (
    <div className={`container ${largeMode ? "large" : ""}`}>
      {/* NAVBAR */}
      <nav className="nav">
        <h2 tabIndex="0" onFocus={() => speak("Vision AI Home")}>
          VisionAI
        </h2>

        <div className={`nav-links ${menuOpen ? "open" : ""}`}>
          <a href="#" onFocus={() => speak("Home")}>
            Home
          </a>
          <a href="#features" onFocus={() => speak("Features")}>
            Features
          </a>
          <a href="#" onFocus={() => speak("About")}>
            About
          </a>
        </div>

        <div className="nav-actions">
          <button
            className="voice-btn"
            onClick={() => setVoiceOn(!voiceOn)}
          >
            {voiceOn ? "🔊 Voice On" : "🔇 Voice Off"}
          </button>

          <button
            className="zoom-btn"
            onClick={() => setLargeMode(!largeMode)}
          >
            🔍 {largeMode ? "Normal" : "Large"}
          </button>

          <button
            className="menu-btn"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            ☰
          </button>
        </div>
      </nav>

      {/* HERO */}
      <section className="hero">
        <h1
          tabIndex="0"
          onFocus={() => speak("Empowering Vision Through AI")}
        >
          Empowering Vision Through <span>AI</span>
        </h1>

        <p
          className="main-text"
          tabIndex="0"
          onFocus={() =>
            speak(
              "Smart, real-time assistance to help you understand and navigate the world effortlessly"
            )
          }
        >
          Smart, real-time assistance to help you understand and navigate the world effortlessly.
        </p>

        {/* CTA BUTTON */}
        <button
          className="cta-btn"
          onClick={() => speak("Hold or double click to start")}
          onDoubleClick={() => {
            speak("Opening features");
            navigate("/features");
          }}
          onTouchStart={handlePressStart}
          onTouchEnd={handlePressEnd}
          onMouseDown={handlePressStart}
          onMouseUp={handlePressEnd}
          onMouseLeave={handlePressEnd}
        >
          Get Started (Hold)
        </button>
      </section>
    </div>
  );
}