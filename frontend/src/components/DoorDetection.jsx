import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import "./DoorDetection.css";

function DoorDetection() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const lastSpokenRef = useRef("");

  const [image, setImage] = useState(null);
  const [guidance, setGuidance] = useState(
    "Starting door detection..."
  );

  const [error, setError] = useState("");
  const speak = (text) => {
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    window.speechSynthesis.speak(utterance);
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "environment",
        },
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      speak("Door detection started");
    } catch (err) {
      console.error(err);
      setError("Camera permission denied");
      speak("Camera permission denied");
    }
  };

  const captureFrame = async () => {
    if (!canvasRef.current || !videoRef.current) return;

    const canvas = canvasRef.current;
    const video = videoRef.current;

    if (video.videoWidth === 0 || video.videoHeight === 0)
      return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0);

    const imageData = canvas.toDataURL("image/jpeg");

    try {
      const res = await axios.post(
        `${import.meta.env.VITE_API_URL}/detect-door`,
        {
          image: imageData,
        }
      );

      setImage(res.data.image);
      setGuidance(res.data.guidance);

      if (
        res.data.guidance !== lastSpokenRef.current
      ) {
        lastSpokenRef.current = res.data.guidance;

        if (res.data.audio) {
          const audio = new Audio(res.data.audio);

          audio.play().catch(() => {});
        } else {
          speak(res.data.guidance);
        }
      }
    } catch (err) {
      console.error("Door detection error:", err);
    }
  };

  useEffect(() => {
    startCamera();

    const interval = setInterval(() => {
      captureFrame();
    }, 1000);

    return () => {
      clearInterval(interval);

      if (videoRef.current?.srcObject) {
        videoRef.current.srcObject
          .getTracks()
          .forEach((track) => track.stop());
      }
    };
  }, []);

  return (
    <div className="door-container">
      {/* Hidden Elements */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className="hidden-video"
      />

      <canvas
        ref={canvasRef}
        className="hidden-canvas"
      />

      <h1 className="title">
        Door Detection
      </h1>

      {error ? (
        <div className="error-box">
          <p>{error}</p>
        </div>
      ) : (
        <>
          <div className="image-wrapper">
            {image ? (
              <img
                src={image}
                alt="Door Detection"
                className="detected-image"
              />
            ) : (
              <div className="loading-box">
                <p>Detecting doors...</p>
              </div>
            )}
          </div>

          <div className="guidance-box">
            <p className="guidance-label">
              Door Guidance
            </p>

            <p className="guidance-text">
              {guidance}
            </p>
          </div>
        </>
      )}
    </div>
  );
}

export default DoorDetection;