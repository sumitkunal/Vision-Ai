import { useState, useEffect, useRef } from "react";
import "./Features.css";
import { useNavigate } from "react-router-dom";

export default function Features() {
  const [voiceOn] = useState(true);
  const pressTimer = useRef(null);
  const navigate = useNavigate();
  const speak = (text) => {
    if (!voiceOn) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    speak("Choose a feature");
  }, []);

  const handlePressStart = (message) => {
    pressTimer.current = setTimeout(() => {
      speak(message);
    }, 600);
  };

  const handlePressEnd = () => {
    clearTimeout(pressTimer.current);
  };

  const FeatureButton = ({ label, onActivate }) => (
    <button
      className="feature-btn"

      onFocus={() => speak(label)}
      onClick={() =>
        speak(`${label}. Hold or double click to open`)
      }
      onDoubleClick={() => {
        speak(`Opening ${label}`);
      onActivate();
      }}
      onTouchStart={() =>
      handlePressStart(() => {
        speak(`Opening ${label}`);
        onActivate();
      })
    }
      onTouchEnd={handlePressEnd}
      onMouseDown={() =>
      handlePressStart(() => {
        speak(`Opening ${label}`);
        onActivate();
      })
    }
      onMouseUp={handlePressEnd}
      onMouseLeave={handlePressEnd}
    >
      {label}
    </button>
  );

  return (
    <div className="features-container">
      <h1 tabIndex="0" onFocus={() => speak("Choose a feature")}>
        Choose a Feature
      </h1>

      <div className="features-grid">
        <FeatureButton label="Real time object detection" onActivate={() => navigate("/obj")}/>
        <FeatureButton label="Text detection" onActivate={() => navigate("/ocr")}/>
        <FeatureButton label="Door detection" onActivate={() => navigate("/door")}/>
        <FeatureButton label="Click an image"
        onActivate={() => navigate("/click-image")} />
      </div>
    </div>
  );
}