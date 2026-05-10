
from flask import Flask, request, jsonify
from flask_cors import CORS
import os
import cv2
import numpy as np
import base64
import time
import traceback
import logging
from google.genai import types
from ultralytics import YOLO
from io import BytesIO
import gtts
from google import genai
from dotenv import load_dotenv
import tempfile
from paddleocr import PaddleOCR


load_dotenv()
# ============================================
# APP SETUP
# ============================================
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

app = Flask(__name__)
CORS(app)

logging.getLogger("ppocr").setLevel(logging.ERROR)
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
client = genai.Client(api_key=GEMINI_API_KEY)
# print("API KEY:", os.getenv("GEMINI_API_KEY"))   
# LOAD MODELS
#OCR MODEL CONFIG
ocr_model = PaddleOCR(
    use_angle_cls=True,
    lang='en',
    det_limit_side_len=1280,
    det_db_thresh=0.3,
    det_db_box_thresh=0.5,
    det_db_unclip_ratio=1.8,
    rec_algorithm='SVTR_LCNet',

    use_space_char=True,
    # show_log=False
)
#Costom trained yolo model
model = YOLO(os.path.join(BASE_DIR, "yolov8m.pt"))
#custom  trained door model
door_model = YOLO(os.path.join(BASE_DIR, "my_model2.pt"))

last_spoken_text = ""
last_spoken_time = 0

audio_cache = {}

MIN_SPEAK_INTERVAL = 3

# ============================================
# DISTANCE ESTIMATION
# ============================================

def estimate_distance(
    bbox,
    known_width=0.5,
    focal_length=700
):

    x1, y1, x2, y2 = bbox

    pixel_width = x2 - x1

    if pixel_width <= 0:
        return None

    distance = (
        known_width * focal_length
    ) / pixel_width

    return round(distance, 2)

# ============================================
# SPEECH CONTROL
# ============================================

def should_speak(new_text):

    global last_spoken_text
    global last_spoken_time

    current_time = time.time()

    if not new_text:
        return False

    if new_text == last_spoken_text:
        return False

    if current_time - last_spoken_time < MIN_SPEAK_INTERVAL:
        return False

    last_spoken_text = new_text
    last_spoken_time = current_time

    return True

# ============================================
# TEXT TO SPEECH
# ============================================

def text_to_speech(text):

    if text in audio_cache:
        return audio_cache[text]

    tts = gtts.gTTS(text)

    fp = BytesIO()

    tts.write_to_fp(fp)

    fp.seek(0)

    audio_base64 = base64.b64encode(
        fp.read()
    ).decode()

    audio_cache[text] = audio_base64

    return audio_base64

# ============================================
# OBJECT DETECTION
# ============================================

def process_frame(frame):

    results = model(frame)[0]

    detections = []

    if results.boxes is not None:

        for box in results.boxes:

            x1, y1, x2, y2 = map(
                int,
                box.xyxy[0]
            )

            cls_id = int(box.cls[0])

            conf = float(box.conf[0])

            if conf < 0.5:
                continue

            label = model.names[cls_id]

            distance = estimate_distance(
                [x1, y1, x2, y2]
            )

            center_x = (x1 + x2) / 2

            position = (
                "left"
                if center_x < frame.shape[1] / 2
                else "right"
            )

            detections.append({
                "label": label,
                "distance": distance,
                "position": position,
                "bbox": [x1, y1, x2, y2]
            })

            cv2.rectangle(
                frame,
                (x1, y1),
                (x2, y2),
                (0, 255, 0),
                2
            )

            cv2.putText(
                frame,
                f"{label} {distance}m",
                (x1, y1 - 10),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.6,
                (0, 255, 0),
                2
            )

    return frame, detections

# ============================================
# GUIDANCE
# ============================================

def generate_guidance(detections):

    if not detections:
        return "Path clear"

    valid = [
        d for d in detections
        if d["distance"] is not None
    ]

    if not valid:

        det = detections[0]

        return (
            f"{det['label']} "
            f"detected on {det['position']}"
        )

    det = min(
        valid,
        key=lambda x: x["distance"]
    )

    label = det["label"]
    dist = det["distance"]
    pos = det["position"]

    if dist < 1.5:
        return f"Stop! {label} very close on {pos}"

    elif dist < 3:
        return f"Caution! {label} {dist} meters on {pos}"

    else:
        return "Path clear"

# ============================================
# DOOR DETECTION
# ============================================

def process_door_frame(frame):

    results = door_model(frame)[0]

    detections = []

    if results.boxes is not None:

        for box in results.boxes:

            x1, y1, x2, y2 = map(
                int,
                box.xyxy[0]
            )

            conf = float(box.conf[0])

            if conf < 0.5:
                continue

            distance = estimate_distance(
                [x1, y1, x2, y2]
            )

            center_x = (x1 + x2) / 2

            position = (
                "left"
                if center_x < frame.shape[1] / 2
                else "right"
            )

            detections.append({
                "label": "door",
                "distance": distance,
                "position": position,
                "bbox": [x1, y1, x2, y2]
            })

            cv2.rectangle(
                frame,
                (x1, y1),
                (x2, y2),
                (255, 0, 0),
                2
            )

            cv2.putText(
                frame,
                f"door {distance}m",
                (x1, y1 - 10),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.6,
                (255, 0, 0),
                2
            )

    return frame, detections

# ============================================
# IMAGE ENHANCEMENT FOR OCR
# ============================================

def enhance_text_image(frame):

    # Resize for better OCR
    frame = cv2.resize(
        frame,
        None,
        fx=2,
        fy=2,
        interpolation=cv2.INTER_CUBIC
    )

    # Mild denoise
    frame = cv2.fastNlMeansDenoisingColored(
        frame,
        None,
        10,
        10,
        7,
        21
    )

    # Sharpen image
    kernel = np.array([
        [0, -1, 0],
        [-1, 5,-1],
        [0, -1, 0]
    ])

    frame = cv2.filter2D(
        frame,
        -1,
        kernel
    )

    return frame

# ============================================
# OCR PROCESSING
# ============================================

def process_text_recognition(frame):

    try:

        # ====================================
        # ENHANCE IMAGE
        # ====================================

        enhanced = enhance_text_image(frame)

        # ====================================
        # OCR
        # ====================================

        results = ocr_model.ocr(
            enhanced,
            cls=True
        )

        detected_texts = []

        if results and results[0]:

            for line in results[0]:

                try:

                    text = line[1][0]

                    confidence = float(
                        line[1][1]
                    )

                    print(
                        f"Detected: "
                        f"{text} "
                        f"({confidence:.2f})"
                    )

                    # HIGHER CONFIDENCE
                    if confidence > 0.65:

                        cleaned = text.strip()

                        if len(cleaned) > 1:
                            detected_texts.append(
                                cleaned
                            )

                except Exception as e:

                    print(
                        "OCR Line Parse Error:",
                        e
                    )

        # Remove duplicates
        detected_texts = list(
            dict.fromkeys(detected_texts)
        )

        full_text = " ".join(
            detected_texts
        ).strip()

        print("===================================")
        print("FINAL OCR TEXT:")
        print(full_text)
        print("===================================")

        return full_text

    except Exception as e:

        print("OCR Processing Error:")
        print(traceback.format_exc())

        return ""

# ============================================
# HOME ROUTE
# ============================================

@app.route('/')
def index():

    return "Blind Assist Server Running"

# ============================================
# OBJECT DETECTION ROUTE
# ============================================

@app.route('/infer', methods=['POST'])
def infer():

    try:

        data = request.json

        if 'image' not in data:

            return jsonify({
                "error": "No image provided"
            }), 400

        image_data = data['image'].split(',')[1]

        img_bytes = base64.b64decode(
            image_data
        )

        np_arr = np.frombuffer(
            img_bytes,
            np.uint8
        )

        frame = cv2.imdecode(
            np_arr,
            cv2.IMREAD_COLOR
        )

        if frame is None:

            return jsonify({
                "error": "Invalid image"
            }), 400

        processed, detections = process_frame(
            frame
        )

        guidance = generate_guidance(
            detections
        )

        audio = None

        if should_speak(guidance):

            audio = text_to_speech(
                guidance
            )

        _, buffer = cv2.imencode(
            '.jpg',
            processed
        )

        img_base64 = base64.b64encode(
            buffer
        ).decode()

        return jsonify({

            "image":
            f"data:image/jpeg;base64,{img_base64}",

            "guidance": guidance,

            "audio":
            f"data:audio/mp3;base64,{audio}"
            if audio else None,

            "detections": detections
        })

    except Exception as e:

        print(traceback.format_exc())

        return jsonify({
            "error": str(e)
        }), 500

# ============================================
# DOOR DETECTION ROUTE
# ============================================

@app.route('/detect-door', methods=['POST'])
def detect_door():

    try:

        data = request.json

        if 'image' not in data:

            return jsonify({
                "error": "No image provided"
            }), 400

        image_data = data['image'].split(',')[1]

        img_bytes = base64.b64decode(
            image_data
        )

        np_arr = np.frombuffer(
            img_bytes,
            np.uint8
        )

        frame = cv2.imdecode(
            np_arr,
            cv2.IMREAD_COLOR
        )

        if frame is None:

            return jsonify({
                "error": "Invalid image"
            }), 400

        processed, detections = process_door_frame(
            frame
        )

        if detections:

            det = detections[0]

            guidance = (
                f"Door detected on "
                f"{det['position']} at "
                f"{det['distance']} meters"
            )

        else:

            guidance = "No door detected"

        audio = None

        if should_speak(guidance):

            audio = text_to_speech(
                guidance
            )

        _, buffer = cv2.imencode(
            '.jpg',
            processed
        )

        img_base64 = base64.b64encode(
            buffer
        ).decode()

        return jsonify({

            "image":
            f"data:image/jpeg;base64,{img_base64}",

            "guidance": guidance,

            "audio":
            f"data:audio/mp3;base64,{audio}"
            if audio else None,

            "detections": detections
        })

    except Exception as e:

        print(traceback.format_exc())

        return jsonify({
            "error": str(e)
        }), 500

# ============================================
# OCR ROUTE
# ============================================

@app.route('/read-text', methods=['POST'])
def read_text():

    try:

        data = request.json

        if not data or 'image' not in data:

            return jsonify({
                "error": "No image provided"
            }), 400

        raw_image_data = data['image']

        if ',' in raw_image_data:

            image_data = raw_image_data.split(',')[1]

        else:

            image_data = raw_image_data

        img_bytes = base64.b64decode(
            image_data
        )

        np_arr = np.frombuffer(
            img_bytes,
            np.uint8
        )

        frame = cv2.imdecode(
            np_arr,
            cv2.IMREAD_COLOR
        )

        if frame is None:

            return jsonify({
                "error": "Invalid image"
            }), 400

        # ====================================
        # OCR
        # ====================================

        extracted_text = process_text_recognition(
            frame
        )

        if extracted_text:

            guidance = extracted_text

        else:

            guidance = (
                "No readable text detected"
            )

        audio = None

        try:

            audio_data = text_to_speech(
                guidance
            )

            audio = (
                f"data:audio/mp3;base64,"
                f"{audio_data}"
            )

        except Exception as tts_error:

            print("TTS Error:")
            print(tts_error)

        return jsonify({

            "text": guidance,

            "audio": audio

        })

    except Exception as e:

        print("\n========== OCR ERROR ==========")
        print(traceback.format_exc())
        print("================================\n")

        return jsonify({
            "error": str(e)
        }), 500



@app.route("/analyze", methods=["POST"])
def analyze():

    try:

        if "image" not in request.files:
            return jsonify({
                "error": "No image uploaded"
            }), 400

        image = request.files["image"]

        # Read image bytes
        image_bytes = image.read()

        # Correct Gemini request
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=[
                "Describe this image for a visually impaired person in simple clear language.",
                types.Part.from_bytes(
                    data=image_bytes,
                    mime_type="image/jpeg",
                ),
            ],
        )

        return jsonify({
            "description": response.text
        })

    except Exception as e:

        print("FULL ERROR:", str(e))

        return jsonify({
            "error": str(e)
        }), 500



# ============================================
# MAIN
# ============================================

if __name__ == '__main__':

    print("===================================")
    print("Starting Blind Assist App...")
    print("===================================")

    app.run(
        host='0.0.0.0',
        port=int(os.environ.get("PORT", 5000))
        # debug=True
    )