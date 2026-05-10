import { useRef, useState, useEffect } from "react";
import "./ClickImage.css";

export default function ClickImage() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const [stream, setStream] = useState(null);
  const [responseText, setResponseText] = useState("");
  const [loading, setLoading] = useState(false);
  
  const [speechTrigger, setSpeechTrigger] = useState("");

  const speak = (text) => {
    if (!text) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    window.speechSynthesis.cancel();
  };

  const startCamera = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: true,
      });

      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }

      setStream(mediaStream);
      speak("Camera ready");
    } catch (err) {
      console.error(err);
      setResponseText("Camera access denied");
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
  };

  const captureAndAnalyze = async () => {
    try {
      setLoading(true);
      setResponseText("Analyzing image...");

      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (!video || !canvas) {
        setResponseText("Camera not ready");
        return;
      }

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const ctx = canvas.getContext("2d");
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise((resolve) => {
        canvas.toBlob(resolve, "image/jpeg", 0.95);
      });

      if (!blob) {
        setResponseText("Failed to capture image");
        return;
      }

      const formData = new FormData();
      formData.append("image", blob, "capture.jpg");

      // Send request
      const res = await fetch(`${import.meta.env.VITE_API_URL}/analyze`, {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      console.log("Backend response:", data);

      const text = data.description || "No description received";

      // 1. Update the UI Text instantly
      setResponseText(text);

      // 2. Trigger the speech state (which fires the useEffect below)
      setSpeechTrigger(text);

    } catch (err) {
      console.error(err);
      setResponseText("Failed to analyze image");
    } finally {
      setLoading(false);
    }
  };

  // --- HOOKS ---

  // 1. Initialize and cleanup camera
  useEffect(() => {
    startCamera();

    return () => {
      stopCamera();
      window.speechSynthesis.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. NEW: Watch for new text and speak it ONLY after the screen updates
  useEffect(() => {
    if (speechTrigger) {
      speak(speechTrigger);
      
      // Clear the trigger immediately so it doesn't repeat
      setSpeechTrigger(""); 
    }
  }, [speechTrigger]);

  return (
    <div className="camera-container">
      <h1>Vision AI</h1>

      {/* VIDEO */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="video"
      />

      {/* HIDDEN CANVAS */}
      <canvas
        ref={canvasRef}
        className="canvas"
      />

      {/* BUTTONS */}
      <div className="controls">
        <button
          onClick={captureAndAnalyze}
          disabled={loading}
        >
          {loading ? "Analyzing..." : "Capture & Analyze"}
        </button>

        <button onClick={stopSpeaking}>
          Stop Speaking
        </button>
      </div>

      {/* RESPONSE */}
      <div className="response-box">
        <h3>AI Response</h3>

        <div className="response-content">
          <p>{responseText}</p>
        </div>
      </div>
    </div>
  );
}