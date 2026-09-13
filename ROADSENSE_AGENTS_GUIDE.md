# RoadSense AI - Agents, Required Libraries & API Architecture Guide

This document provides a complete breakdown of all **AI Agents**, **Required Libraries**, and **External/Internal APIs** utilized in the RoadSense AI platform.

---

## 🤖 1. RoadSense AI Agents

### 1.1 YOLO Computer Vision Damage Detection Agent
- **Module**: `backend/app/agent/agent.py` (`detect_single_frame_damage`, `detect_road_damage`)
- **Primary Model**: Ultralytics YOLOv8 / YOLOv11 (`backend/app/weights/best.pt`)
- **Functionality**:
  - Ingests video keyframes and live dashcam camera streams.
  - Detects road surface distresses (Potholes, Alligator Cracks, Fissures).
  - Outputs defect class, confidence percentage, and bounding box coordinates `[x1, y1, x2, y2]`.

### 1.2 Gemini Voice & Conversational Assistant Agent
- **Module**: `backend/app/agent/agent.py` (`process_voice_agent_query`)
- **API / SDK**: Google GenAI SDK (`google-genai`), models: `gemini-2.5-flash`, `gemini-1.5-flash`.
- **Functionality**:
  - Processes natural language voice queries and chatbot inputs.
  - Provides instant intent-matching for dashboard tab navigation (`NAVIGATE_TAB`).
  - Triggers live camera stream controls (`TRIGGER_CAMERA`).
  - Filters 3D Leaflet defect map markers by risk level (`FILTER_MAP`).
  - Falls back to Gemini LLM generative responses for complex queries.

### 1.3 3D Depth Profiling & Material Estimator Agent
- **Module**: `backend/app/agent/depth_analyzer.py` (`compute_depth_profile_from_crop`, `calculate_asphalt_material_cost`)
- **Libraries**: OpenCV, NumPy, SciPy
- **Functionality**:
  - Crops defect regions from original frames.
  - Applies edge-preserving contour gradient algorithms to measure max depth in cm.
  - Computes 3D void volume in liters and asphalt fill weight in kg.
  - Calculates estimated repair budget based on asphalt market rates.

### 1.4 Optical Frame Quality & Restoration Inspector Agent
- **Module**: `backend/app/agent/tools.py` (`extract_frames`, `check_frame_quality`, `enhance_frame`)
- **Libraries**: OpenCV (`cv2`)
- **Functionality**:
  - Adaptive keyframe extraction from upload videos (MP4, MOV, AVI).
  - Computes Laplacian variance blur scores and brightness levels.
  - Applies CLAHE (Contrast Limited Adaptive Histogram Equalization) and unsharp masking to restore degraded/low-light frames.

### 1.5 Automated Repair Contract & Tender Dispatch Agent
- **Module**: `backend/app/main.py` (`save_repair_contract`, `load_repair_contracts`, `dispatch_contract`)
- **Libraries/DB**: SQLite3 (`roadsense.db`), PostgreSQL (`psycopg2` / Supabase), Python `smtplib`.
- **Functionality**:
  - Groups high-risk defects into municipal work tenders (`CTR-2026-xx`, `WO-xxxxxx`).
  - Persists contract states directly in database.
  - Dispatches automated email work orders to municipal authorities and contractors.

### 1.6 GPS Telemetry & Reverse Geocoding Agent
- **Module**: `backend/app/main.py` (`reverse_geocode_coords`, `append_gps_point`)
- **API**: OpenStreetMap Nominatim Reverse Geocoding API
- **Functionality**:
  - Ingests GPS coordinate streams.
  - Performs live reverse-geocoding to convert `(lat, lon)` coordinates into human-readable street names.
  - Plots defect markers on interactive Leaflet 3D maps.

---

## 📦 2. Required Libraries & Installation Commands

### 2.1 Complete Python Package List
```txt
# Core Web & API Framework
fastapi>=0.110.0
uvicorn>=0.28.0
pydantic>=2.6.0
python-dotenv>=1.0.0
python-multipart>=0.0.9

# AI & Computer Vision Libraries
google-genai>=1.31.0
ultralytics>=8.1.0
torch>=2.2.0
torchvision>=0.17.0
opencv-python>=4.9.0
pillow>=10.2.0
numpy>=1.26.0
scipy>=1.12.0

# Database Drivers
psycopg2-binary>=2.9.9
sqlalchemy>=2.0.28
```

### 2.2 Installation Command
To install all required libraries, run:
```bash
pip install fastapi uvicorn pydantic python-dotenv python-multipart google-genai ultralytics torch torchvision opencv-python pillow numpy scipy psycopg2-binary sqlalchemy
```

---

## 🌐 3. APIs Used in RoadSense

| API Name | Type | Purpose | Endpoint / Package |
| :--- | :--- | :--- | :--- |
| **Google Gemini AI API** | External LLM API | Voice queries, intelligent context answering | `google-genai` (`gemini-2.5-flash`) |
| **YOLOv8/v11 Inference API** | Internal Neural Network | Real-time pothole & defect detection | `ultralytics.YOLO` |
| **OSM Nominatim Geocoding API** | External REST API | Convert GPS coords to road street names | `https://nominatim.openstreetmap.org/reverse` |
| **SMTP Email Dispatch API** | External Mail Protocol | Send official work order dispatches to contractors | Python `smtplib.SMTP_SSL("smtp.gmail.com", 465)` |
| **Supabase PostgreSQL API** | Cloud Relational DB | Cloud database storage for damages & contracts | `psycopg2` driver |
| **SQLite Local Database** | Embedded Relational DB | Offline local storage for telemetry & tenders | Built-in `sqlite3` |

---

## 🚀 4. Environment Configuration (`.env`)

Ensure your `.env` file in the `backend/` directory contains:
```env
GEMINI_API_KEY=your_gemini_api_key_here
EMAIL_MINE=your_email@gmail.com
EMAIL_PASSWORD=your_app_password_here
host=your_supabase_host
database=postgres
user=postgres
password=your_db_password
port=5432
```
