from dotenv import load_dotenv
from pathlib import Path
import os

ENV_PATH = Path(__file__).resolve().parents[2] / ".env"
load_dotenv(ENV_PATH)
load_dotenv() # Fallback

try:
    from google import genai
except ImportError:
    genai = None

from .tools import (
    extract_frames,
    check_frame_quality,
    enhance_frame
)
from .depth_analyzer import compute_depth_profile_from_crop, calculate_asphalt_material_cost

import threading

def get_gemini_api_key():
    return os.getenv("GEMINI_API_KEY") or os.getenv("gemini_api_key") or os.getenv("api_key")

gemini_api_key = get_gemini_api_key()
MODEL_PATH = Path(__file__).resolve().parents[1] / "weights" / "best.pt"
_CACHED_YOLO_MODEL = None
_YOLO_LOCK = threading.RLock()


def get_yolo_model():
    global _CACHED_YOLO_MODEL
    with _YOLO_LOCK:
        if _CACHED_YOLO_MODEL is not None:
            return _CACHED_YOLO_MODEL
        try:
            from ultralytics import YOLO
            if MODEL_PATH.exists():
                _CACHED_YOLO_MODEL = YOLO(str(MODEL_PATH))
                return _CACHED_YOLO_MODEL
            else:
                alt_path = Path.cwd() / "backend" / "app" / "weights" / "best.pt"
                if alt_path.exists():
                    _CACHED_YOLO_MODEL = YOLO(str(alt_path))
                    return _CACHED_YOLO_MODEL
                print(f"Warning: YOLO weights not found at {MODEL_PATH}")
        except Exception as e:
            print(f"Failed to load YOLO model: {e}")
        return None


def detect_single_frame_damage(frame_input, conf: float = 0.04):
    """
    Detect damage on a single frame (path or cv2/numpy image) with thread safety.
    """
    model = get_yolo_model()
    if model is None:
        return {
            "status": "error",
            "message": "YOLO model unavailable",
            "detections": []
        }

    try:
        with _YOLO_LOCK:
            results = model.predict(source=frame_input, verbose=False, conf=conf, imgsz=640)
        result = results[0]
        names = result.names
        detections = []

        for box in result.boxes:
            class_id = int(box.cls[0])
            detections.append({
                "class": names[class_id],
                "confidence": round(float(box.conf[0]), 4),
                "box": [round(float(value), 2) for value in box.xyxy[0].tolist()]
            })

        return {
            "status": "success",
            "detections": detections,
            "detection_count": len(detections)
        }
    except Exception as e:
        print(f"YOLO frame detection error: {e}")
        return {
            "status": "error",
            "message": str(e),
            "detections": []
        }


def detect_road_damage(frame_paths):
    model = get_yolo_model()
    if model is None:
        return {
            "status": "error",
            "message": f"YOLO model not found at {MODEL_PATH} or ultralytics not installed.",
            "detections": [],
            "detection_count": 0
        }

    detections = []

    for frame_path in frame_paths:
        try:
            with _YOLO_LOCK:
                results = model.predict(source=frame_path, verbose=False, conf=0.04, imgsz=640)
            result = results[0]
            names = result.names

            for box in result.boxes:
                class_id = int(box.cls[0])
                detections.append({
                    "frame": str(frame_path),
                    "class": names[class_id],
                    "confidence": round(float(box.conf[0]), 4),
                    "box": [round(float(value), 2) for value in box.xyxy[0].tolist()]
                })
        except Exception as e:
            print(f"Error predicting frame {frame_path}: {e}")

    return {
        "status": "success",
        "model": str(MODEL_PATH),
        "detections": detections,
        "detection_count": len(detections)
    }


def build_analysis_score(quality_results, detection_result):
    quality_score = round(
        sum(result.get("quality_score", 0) for result in quality_results)
        / len(quality_results) * 100
    ) if quality_results else 0
    detections = detection_result.get("detections", [])
    num_detections = len(detections)
    detection_confidence = round(
        sum(item["confidence"] for item in detections) / len(detections) * 100
    ) if detections else 0

    if num_detections == 0:
        damage_penalty = 0
        severity_rating = "Low / None"
    elif num_detections <= 2:
        damage_penalty = min(30, round(num_detections * 12 + (detection_confidence * 0.1)))
        severity_rating = "Moderate"
    elif num_detections <= 5:
        damage_penalty = min(50, round(num_detections * 10 + (detection_confidence * 0.15)))
        severity_rating = "High"
    else:
        damage_penalty = min(70, round(num_detections * 8 + (detection_confidence * 0.2)))
        severity_rating = "Critical"

    surface_integrity = max(0, 100 - damage_penalty)

    if num_detections == 0 and quality_score >= 80:
        road_condition_score = 98
    else:
        road_condition_score = max(0, min(100, round(surface_integrity * 0.8 + quality_score * 0.2)))

    if road_condition_score >= 90:
        road_grade = "A"
        grade_label = "Excellent Condition"
        action_directive = "Optimal Road Condition. Regular routine monitoring advised."
        grade_color = "green"
    elif road_condition_score >= 75:
        road_grade = "B"
        grade_label = "Good Condition"
        action_directive = "Minor wear detected. Scheduled preventive maintenance recommended."
        grade_color = "blue"
    elif road_condition_score >= 60:
        road_grade = "C"
        grade_label = "Fair Condition"
        action_directive = "Noticeable road damage. Patchwork repair recommended."
        grade_color = "amber"
    elif road_condition_score >= 40:
        road_grade = "D"
        grade_label = "Poor Condition"
        action_directive = "Significant pavement distress. Priority asphalt resurfacing required."
        grade_color = "orange"
    else:
        road_grade = "F"
        grade_label = "Critical Hazard"
        action_directive = "Severe structural road damage! Emergency repair work needed."
        grade_color = "red"

    return {
        "road_condition_score": road_condition_score,
        "road_grade": road_grade,
        "grade_label": grade_label,
        "grade_color": grade_color,
        "quality_score": quality_score,
        "damage_detections": num_detections,
        "detection_confidence": detection_confidence,
        "surface_integrity": surface_integrity,
        "severity_rating": severity_rating,
        "action_directive": action_directive,
    }


def build_capture_recommendation(quality_results, total_frames):
    poor_frames = [result for result in quality_results if result.get("quality_status") == "poor"]

    if not total_frames:
        return {
            "needs_reupload": True,
            "message": "No frames were extracted. Please re-upload a playable MP4 or MOV video."
        }

    if not poor_frames:
        return {
            "needs_reupload": False,
            "message": "The video quality is suitable for analysis."
        }

    low_resolution = any(
        result.get("width", 0) < 640 or result.get("height", 0) < 360
        for result in poor_frames
    )
    blurry = any(result.get("blur_score", 0) < 100 for result in poor_frames)
    dark_or_bright = any(
        result.get("brightness", 0) < 40 or result.get("brightness", 0) > 220
        for result in poor_frames
    )

    suggestions = []
    if low_resolution:
        suggestions.append("record at 640x360 or higher")
    if blurry:
        suggestions.append("use a steadier camera and avoid fast movement")
    if dark_or_bright:
        suggestions.append("use a better-lit scene without direct glare")

    suggestions.append("use a wider road-facing angle so the road surface is visible")
    return {
        "needs_reupload": True,
        "message": "Some frames remain unsuitable. Please re-upload the video with " + ", ".join(suggestions) + "."
    }


def ask_gemini_for_capture_advice(quality_results, local_recommendation):
    api_key = get_gemini_api_key()
    if genai is None or not api_key:
        return None

    candidate_models = ["gemini-2.5-flash", "gemini-2.5-flash", "gemini-1.5-flash", "gemini-2.0-flash"]
    summary = [
        {
            "width": result.get("width"),
            "height": result.get("height"),
            "blur_score": result.get("blur_score"),
            "brightness": result.get("brightness"),
            "quality_status": result.get("quality_status")
        }
        for result in quality_results
    ]
    prompt = (
        "Review these automated road-video frame quality measurements. "
        "Return one concise recommendation stating whether the user should re-upload, "
        "and whether a wider, steadier, better-lit, or different camera angle is needed. "
        f"Measurements: {summary}. Local recommendation: {local_recommendation['message']}"
    )

    try:
        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt
        )
        if response.text:
            return response.text.strip()
    except Exception as error:
        print(f"Gemini capture advice skipped: {error}")
    return None


def run_agent(video_path: str):

    print("Agent started")


    video_file = Path(video_path)
    frames_folder = video_file.parent / f"{video_file.stem}_frames"
    enhanced_folder = video_file.parent / f"{video_file.stem}_enhanced"
    extraction_result = extract_frames(video_path, str(frames_folder))

    if extraction_result["status"] != "success":
        return extraction_result

    frame_paths = extraction_result.get("frame_paths", [])
    print(f"Extracted {len(frame_paths)} total frames from video")

    # Sample up to 40 evenly spaced keyframes across video for rapid detection
    if len(frame_paths) > 40:
        step = len(frame_paths) // 40
        sampled_frame_paths = frame_paths[::step][:40]
    else:
        sampled_frame_paths = frame_paths

    # -------------------------
    # 2. Check each frame
    # -------------------------

    processed_frames = []

    for frame_path in sampled_frame_paths:

        print(
            f"Checking: {frame_path}"
        )

        quality = check_frame_quality(
            frame_path
        )

        if quality["quality_status"] == "good":

            processed_frames.append({
                "original": frame_path,
                "final_frame": frame_path,
                "action": "accepted",
                "quality": quality
            })

            continue

        print(
            f"Poor quality: {frame_path}"
        )

        enhancement = enhance_frame(
            frame_path,
            str(enhanced_folder)
        )

        if enhancement["status"] != "success":
            continue

        enhanced_path = enhancement[
            "enhanced"
        ]


        enhanced_quality = check_frame_quality(
            enhanced_path
        )

        if (
            enhanced_quality["quality_status"]
            == "good"
        ):

            processed_frames.append({
                "original": frame_path,
                "final_frame": enhanced_path,
                "action": "enhanced",
                "quality": enhanced_quality
            })

        else:

            processed_frames.append({
                "original": frame_path,
                "final_frame": None,
                "action": "rejected",
                "quality": enhanced_quality
            })
    quality_results = [frame["quality"] for frame in processed_frames]
    local_recommendation = build_capture_recommendation(
        quality_results,
        len(frame_paths)
    )
    gemini_advice = ask_gemini_for_capture_advice(
        quality_results,
        local_recommendation
    )
    detection_result = detect_road_damage(
        [frame["final_frame"] for frame in processed_frames if frame["final_frame"]]
    )
    analysis_score = build_analysis_score(quality_results, detection_result)

    return {
        "status": "success",
        "total_frames": len(frame_paths),
        "processed_frames": processed_frames,
        "capture_recommendation": local_recommendation,
        "gemini_advice": gemini_advice,
        "damage_detection": detection_result,
        "analysis_score": analysis_score
    }


def process_voice_agent_query(user_query: str, context: dict = None) -> dict:
    """
    Process a voice or text query from the user. Acts as a full site chatbot explaining
    RoadSense features, road damage detection, quality audits, forecasts, and executing actions.
    """
    query_lower = (user_query or "").strip().lower()
    ctx = context or {}

    total_damages = ctx.get("total_damages", 5)
    high_risk = ctx.get("high_risk_count", 3)
    ready_contracts = ctx.get("ready_contracts", 3)

    # =========================================================
    # 1. EXPLICIT SITE EXPLANATION & CHATBOT KNOWLEDGE BASE
    # =========================================================

    # --- Site Overview & Explanation Queries ---
    if any(k in query_lower for k in ["what is roadsense", "explain this site", "explain this website", "what is this app", "what is roadguard", "what does this site do", "about this project", "tell me about roadsense"]):
        return {
            "spoken_response": "RoadSense is an AI-powered municipal road infrastructure monitoring system built by Team NULL. It detects road hazards like potholes using computer vision, tracks GPS defect locations on a 3D map, predicts 12-month road deterioration, and automatically generates repair contracts.",
            "action": "NAVIGATE_TAB",
            "action_data": {"target": "dashboard-section"}
        }

    elif any(k in query_lower for k in ["who built", "who created", "team null", "parakram", "developer", "author"]):
        return {
            "spoken_response": "RoadSense was developed by Team NULL for the Parakram 1.0 initiative. It combines YOLO computer vision, Gemini AI, GPS mapping, and automated smart repair contracts.",
            "action": "GENERAL_INFO",
            "action_data": {}
        }

    elif any(k in query_lower for k in ["what features", "what can you do", "help", "how to use", "options", "commands"]):
        return {
            "spoken_response": "You can ask me to navigate tabs, filter high-risk defects on the 3D map, explain damage forecasts, view repair contracts, run quality audits, or start live camera streaming. Try saying: Show 3D map or What is the 6 month forecast.",
            "action": "GENERAL_INFO",
            "action_data": {}
        }

    # --- Feature Specific Explanations ---
    elif any(k in query_lower for k in ["how does damage detection work", "yolo", "detect potholes", "computer vision", "how do you detect"]):
        return {
            "spoken_response": "Damage detection uses a custom YOLO deep learning model. When dashcam video or camera feed is ingested, the system extracts video frames, checks image quality, and identifies defect classes such as severe potholes, alligator cracks, and structural wear with confidence scores.",
            "action": "NAVIGATE_TAB",
            "action_data": {"target": "telemetry-section"}
        }

    elif any(k in query_lower for k in ["how to upload", "upload video", "dashcam", "telemetry input", "supported files"]):
        return {
            "spoken_response": "To ingest telemetry data, go to the Live Camera & Data Ingestion section. Drag and drop dashcam MP4, AVI, or MOV files, or upload GPS CSV logs. Click 'Process Telemetry Stream' to run automatic detection.",
            "action": "NAVIGATE_TAB",
            "action_data": {"target": "telemetry-section"}
        }

    elif any(k in query_lower for k in ["how do repair contracts work", "explain contracts", "tenders", "contractor"]):
        return {
            "spoken_response": "Repair contracts group detected road hazards by geographic zones into automated municipal tenders with estimated budget costs and urgency levels. Municipal administrators can review and dispatch contracts directly to contractors.",
            "action": "NAVIGATE_TAB",
            "action_data": {"target": "tenders-section"}
        }

    elif any(k in query_lower for k in ["how does forecast work", "explain forecast", "deterioration model", "predictive"]):
        return {
            "spoken_response": "The future forecast uses predictive deterioration velocity modeling to project road defect expansion across 3, 6, and 12 months, calculating zone-wise risk scores and estimated municipal repair budgets.",
            "action": "NAVIGATE_TAB",
            "action_data": {"target": "analytics-section"}
        }

    elif any(k in query_lower for k in ["how does quality check work", "explain quality check", "road condition score", "grade", "audit"]):
        return {
            "spoken_response": "Quality check runs dual-screen frame analysis before and after road repairs. It calculates a Road Condition Score from 0 to 100, assigns a letter grade from A to F, checks frame blur and lighting, and generates AI maintenance directives.",
            "action": "NAVIGATE_TAB",
            "action_data": {"target": "audit-section"}
        }

    elif any(k in query_lower for k in ["how does depth analysis work", "explain depth", "depth analysis", "3d profiling", "how deep", "pothole depth", "asphalt calculator", "volume estimation"]):
        return {
            "spoken_response": "Depth analysis uses photometric gradient elevation modeling and edge-preserving contour depression algorithms to measure pothole depth in centimeters, compute defect volume in liters, calculate asphalt fill weight in kilograms, and render rotatable 3D topographic meshes.",
            "action": "NAVIGATE_TAB",
            "action_data": {"target": "depth-section"}
        }

    # --- Greetings & Polite Chatbot Expressions ---
    elif any(k in query_lower for k in ["hello", "hi", "hey", "greetings", "good morning", "good afternoon"]):
        return {
            "spoken_response": "Hello! I am your RoadSense AI Voice Assistant. Ask me anything about municipal road health, damage forecasts, or say a command to navigate the dashboard.",
            "action": "GENERAL_INFO",
            "action_data": {}
        }
    elif any(k in query_lower for k in ["thank you", "thanks", "awesome", "great"]):
        return {
            "spoken_response": "You are welcome! Let me know if you need further information about road telemetry or municipal repair contracts.",
            "action": "GENERAL_INFO",
            "action_data": {}
        }

    # =========================================================
    # 2. DASHBOARD NAVIGATION & LIVE CAMERA CONTROL COMMANDS
    # =========================================================

    # --- Live Camera Start & Stop Triggers ---
    if any(k in query_lower for k in ["start camera", "turn on camera", "start live camera", "enable camera", "launch camera", "start streaming"]):
        return {
            "spoken_response": "Starting live camera feed stream now.",
            "action": "TRIGGER_CAMERA",
            "action_data": {"target": "telemetry-section", "command": "start"}
        }
    elif any(k in query_lower for k in ["stop camera", "turn off camera", "stop live camera", "disable camera"]):
        return {
            "spoken_response": "Stopping live camera feed.",
            "action": "TRIGGER_CAMERA",
            "action_data": {"target": "telemetry-section", "command": "stop"}
        }

    # --- Direct Section & Page Navigation Commands ---
    elif any(k in query_lower for k in [
        "camera feed", "live camera feed", "open live camera", "access live camera", 
        "open camera", "show camera", "telemetry section", "upload section", 
        "camera page", "open telemetry", "go to camera", "access camera page",
        "live camera", "open that live camera", "access live camera feed by voice"
    ]):
        return {
            "spoken_response": "Opening Live Camera Feed & Data Ingestion section.",
            "action": "NAVIGATE_TAB",
            "action_data": {"target": "telemetry-section"}
        }
    elif any(k in query_lower for k in [
        "navigate map", "show map", "open map", "3d map", "gps map", "go to map", 
        "open 3d map", "access map", "map section", "map page", "open map page"
    ]):
        return {
            "spoken_response": "Switching to 3D Road Map section. Loading active damage GPS coordinates.",
            "action": "NAVIGATE_TAB",
            "action_data": {"target": "map-section"}
        }
    elif any(k in query_lower for k in [
        "show forecast", "open forecast", "view forecast", "analytics section", 
        "forecast section", "forecast page", "open forecast page", "access forecast", "future forecast"
    ]):
        return {
            "spoken_response": "Opening Future Damage Forecast section.",
            "action": "NAVIGATE_TAB",
            "action_data": {"target": "analytics-section"}
        }
    elif any(k in query_lower for k in [
        "show contracts", "open contracts", "view tenders", "repair contracts", 
        "contracts section", "tenders section", "contracts page", "open contracts page", "access contracts"
    ]):
        return {
            "spoken_response": f"Opening Repair Contracts section. Currently there are {ready_contracts} pending repair contracts.",
            "action": "NAVIGATE_TAB",
            "action_data": {"target": "tenders-section"}
        }
    elif any(k in query_lower for k in [
        "show quality", "open quality", "quality check", "audit scanner", 
        "audit section", "quality audit", "quality page", "open quality page", "access quality check"
    ]):
        return {
            "spoken_response": "Opening Repair Quality Check scanner.",
            "action": "NAVIGATE_TAB",
            "action_data": {"target": "audit-section"}
        }
    elif any(k in query_lower for k in [
        "show depth", "open depth", "depth analysis", "3d depth", "3d profile", "3d profiling",
        "depth tab", "depth section", "pothole depth", "mesh viewer", "asphalt calculator"
    ]):
        return {
            "spoken_response": "Opening 3D Depth & Profiling section with topographic mesh and asphalt volume analysis.",
            "action": "NAVIGATE_TAB",
            "action_data": {"target": "depth-section"}
        }
    elif any(k in query_lower for k in [
        "show overview", "go home", "dashboard overview", "open dashboard", 
        "overview section", "main page", "open overview page", "dashboard page", "go to overview"
    ]):
        return {
            "spoken_response": f"Returning to Overview. System status: {total_damages} total defects detected, including {high_risk} high risk hazards.",
            "action": "NAVIGATE_TAB",
            "action_data": {"target": "dashboard-section"}
        }

    # --- Map Filtering Commands ---
    elif "high risk" in query_lower or "critical hazard" in query_lower or "filter high" in query_lower:
        return {
            "spoken_response": f"Filtering 3D Road Map to display only High Risk hazards ({high_risk} identified).",
            "action": "FILTER_MAP",
            "action_data": {"target": "map-section", "severity": "High Risk"}
        }
    elif "medium risk" in query_lower or "moderate" in query_lower or "filter medium" in query_lower:
        return {
            "spoken_response": "Filtering 3D Road Map for Medium Risk defects.",
            "action": "FILTER_MAP",
            "action_data": {"target": "map-section", "severity": "Medium Risk"}
        }
    elif "all defects" in query_lower or "reset filter" in query_lower or "show all" in query_lower:
        return {
            "spoken_response": "Displaying all registered defects on 3D Road Map.",
            "action": "FILTER_MAP",
            "action_data": {"target": "map-section", "severity": "All"}
        }

    # =========================================================
    # 3. GEMINI LLM RICH KNOWLEDGE-BASED CHATBOT FALLBACK
    # =========================================================
    api_key = get_gemini_api_key()
    if genai and api_key:
        candidate_models = ["gemini-2.5-flash", "gemini-2.5-flash", "gemini-1.5-flash", "gemini-2.0-flash", "gemini-2.5-flash"]
        prompt = (
            "You are the official AI Chatbot and Assistant for the RoadSense platform (developed by Team NULL for Parakram 1.0). "
            "RoadSense is an AI municipal road monitoring system featuring YOLO pothole detection, 3D Leaflet GPS mapping, "
            "12-month deterioration forecasting, automated repair contract dispatches, quality audits, and live dashcam telemetry ingestion. "
            f"Current Dashboard Context: Total defects: {total_damages}, High Risk: {high_risk}, Pending Repair Contracts: {ready_contracts}. "
            f"User Asked: '{user_query}'. "
            "Answer the user's specific question accurately, directly, and concisely as a helpful chatbot assistant (max 3 sentences). "
            "Never reply with generic template intros like 'I am an AI'. Directly answer what the user asked!"
        )

        for model_name in candidate_models:
            try:
                client = genai.Client(api_key=api_key)
                response = client.models.generate_content(
                    model=model_name,
                    contents=prompt
                )
                text = response.text.strip() if response.text else None
                if text:
                    return {
                        "spoken_response": text,
                        "action": "GENERAL_INFO",
                        "action_data": {}
                    }
            except Exception as err:
                print(f"Gemini model {model_name} failed: {err}")

    # =========================================================
    # 4. DYNAMIC CONVERSATIONAL FALLBACK BASED ON USER QUERY
    # =========================================================
    return {
        "spoken_response": f"Regarding '{user_query}': RoadSense is monitoring {total_damages} defects ({high_risk} high risk) with {ready_contracts} repair contracts ready. You can ask me to navigate tabs, filter hazards, or explain site features.",
        "action": "GENERAL_INFO",
        "action_data": {}
    }

