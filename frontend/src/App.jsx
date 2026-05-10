import React from "react";
import { Routes, Route } from "react-router-dom";
import Home from "./components/Home";
import ObjDetection from "./components/ObjDetection";
import Features from "./components/Features";
import ClickImage from "./components/ClickImage"
import DoorDetection from "./components/DoorDetection";
import OCRReader from "./components/OcrReader";
function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path = "/obj" element = {<ObjDetection />} />
      <Route path = "/features" element = {<Features />} />
      <Route path="/click-image" element={<ClickImage />} />
      <Route path="/door" element={<DoorDetection />} />
      <Route path="/ocr" element={<OCRReader />} />
    </Routes>
  );
}

export default App;