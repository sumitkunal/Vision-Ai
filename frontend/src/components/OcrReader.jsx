import React, { useEffect, useRef, useState } from "react";
import "./OCRReader.css";

function OCRReader() {

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const audioRef = useRef(null);

  const [recognizedText, setRecognizedText] = useState(
    "Waiting to scan..."
  );

  const [isReading, setIsReading] = useState(false);
  const startCamera = async () => {
    try {
      const stream =
        await navigator.mediaDevices.getUserMedia({
          video: {

            facingMode: {
              ideal: "environment",
            },

            width: {
              ideal: 1920,
            },

            height: {
              ideal: 1080,
            },
          },

          audio: false,
        });

      if (videoRef.current) {

        videoRef.current.srcObject = stream;
      }

    } catch (err) {

      console.error("Camera Error:", err);

      setRecognizedText(
        "Camera permission denied or unavailable."
      );
    }
  };

  const stopSpeaking = () => {

    try {

      if (audioRef.current) {

        audioRef.current.pause();

        audioRef.current.currentTime = 0;
      }

      window.speechSynthesis.cancel();

    } catch (err) {

      console.log(err);
    }
  };
  const captureAndRead = async () => {

    if (isReading) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!video || !canvas) return;

    if (video.videoWidth === 0) {

      setRecognizedText(
        "Camera not ready yet."
      );

      return;
    }

    setIsReading(true);

    setRecognizedText(
      "Scanning for text..."
    );

    stopSpeaking();

    try {
      const ctx =
        canvas.getContext("2d");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      ctx.drawImage(
        video,
        0,
        0,
        canvas.width,
        canvas.height
      );
      const guideWidth =
        canvas.width * 0.7;
      const guideHeight =
        canvas.height * 0.3;
      const guideX =
        (canvas.width - guideWidth) / 2;
      const guideY =
        (canvas.height - guideHeight) / 2;
      ctx.strokeStyle = "#00ff99";
      ctx.lineWidth = 5;
      ctx.strokeRect(
        guideX,
        guideY,
        guideWidth,
        guideHeight
      );
      const imageData =
        canvas.toDataURL(
          "image/jpeg",
          1.0
        );
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/read-text`,
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            image: imageData,
          }),
        }
      );

      const data =
        await response.json();

      console.log(
        "OCR RESPONSE:",
        data
      );

      if (data.error) {

        console.error(
          "Backend Error:",
          data.error
        );

        setRecognizedText(
          data.error
        );

        setIsReading(false);

        return;
      }

      let detectedText = "";

      if (
        typeof data.text === "string"
      ) {

        detectedText =
          data.text.trim();

      } else if (
        Array.isArray(data.text)
      ) {

        detectedText =
          data.text.join(" ");

      } else if (data.text) {

        detectedText =
          JSON.stringify(data.text);

      } else {

        detectedText =
          "No readable text detected.";
      }

      console.log(
        "========================"
      );

      console.log(
        "DETECTED TEXT:"
      );

      console.log(
        detectedText
      );

      console.log(
        "========================"
      );
      setRecognizedText(
        () => detectedText
      );

      if (data.audio) {

        try {

          const audio =
            new Audio(data.audio);

          audioRef.current =
            audio;

          audio
            .play()
            .catch((err) => {

              console.log(
                "Audio autoplay blocked:",
                err
              );
            });

        } catch (audioError) {

          console.log(
            audioError
          );
        }
      }

    } catch (err) {

      console.error(
        "OCR Error:",
        err
      );

      setRecognizedText(
        "Failed to connect to backend server."
      );
    }

    setIsReading(false);
  };
  useEffect(() => {

    startCamera();

    return () => {

      stopSpeaking();

      if (
        videoRef.current?.srcObject
      ) {

        videoRef.current.srcObject
          .getTracks()
          .forEach((track) =>
            track.stop()
          );
      }
    };

  }, []);

  return (

    <div className="ocr-container">

      <h1 className="title">
        Vision AI - OCR Reader
      </h1>

      {/* CAMERA */}

      <div className="video-wrapper">

        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="video"
        />

        {/* GUIDE BOX */}

        {/* <div className="scan-box"></div> */}

      </div>

      {/* HIDDEN CANVAS */}

      <canvas
        ref={canvasRef}
        style={{
          display: "none",
        }}
      />

      {/* BUTTONS */}

      <div className="controls">

        <button
          onClick={
            captureAndRead
          }
          disabled={isReading}
          className="read-btn"
        >

          {isReading
            ? "Scanning..."
            : "Read Text"}

        </button>

        <button
          onClick={
            stopSpeaking
          }
          className="stop-btn"
        >
          Stop Audio
        </button>

      </div>

      {/* OCR RESULT */}

      <div className="response-box">

        <h3>
          Detected Text
        </h3>

        <textarea
          className="recognized-text"
          value={recognizedText}
          readOnly
        />

      </div>

    </div>
  );
}

export default OCRReader;