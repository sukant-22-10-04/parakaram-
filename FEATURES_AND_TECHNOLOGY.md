# 🛣️ RoadSense AI — Features & Technology Architecture Guide

This document provides a comprehensive technical breakdown of all core features in **RoadSense AI**, detailing the exact algorithms, machine learning models, signal processing techniques, hardware APIs, and software stack used behind each feature.

---

## 🏗️ System Architecture Overview

RoadSense AI is built as a decoupled, multi-agent AI architecture:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                FRONTEND USER INTERFACE                                 │
│  Glassmorphic Cyber UI (HTML5, Vanilla CSS3, JS ES6+, Leaflet 3D Map, Web Speech API)  │
└───────────────────────────────────────────┬────────────────────────────────────────────┘
                                            │ REST API / JSON Streams
┌───────────────────────────────────────────▼────────────────────────────────────────────┐
│                                 FASTAPI BACKEND CORE                                   │
│            Routing, Async File Processing, Thread Locks, Database Controllers          │
└──────────┬───────────────────┬───────────────────┬───────────────────┬─────────────────┘
           │                   │                   │                   │
┌──────────▼─────────┐ ┌───────▼──────────┐ ┌──────▼───────────┐ ┌─────▼─────────────┐
│ Computer Vision    │ │ 3D Depth & Cost  │ │ Conversational   │ │ GIS & Contract    │
│ Agent (YOLO v8/v11)│ │ Estimator Agent  │ │ AI (Gemini Flash)│ │ Dispatcher Agent  │
└────────────────────┘ └──────────────────┘ └──────────────────┘ └───────────────────┘
           │                   │                   │                   │
┌──────────▼───────────────────▼───────────────────▼───────────────────▼─────────────────┐
│                           PERSISTENCE & CLOUD STORAGE LAYER                            │
│           Supabase PostgreSQL Cloud DB, SQLite3 Local Database, Media Storage          │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 🚀 Core Features & Technologies Behind Them

### 1. Real-Time Dashcam & Telemetry Ingestion Engine
- **Feature Overview**:
  Allows surveyors and autonomous vehicles to stream live camera footage or upload pre-recorded survey files (MP4, MOV, AVI) along with synchronized GPS telemetry data (CSV logs). The engine extracts keyframes at dynamic intervals while indexing latitude, longitude, speed, and timestamp markers.
- **Technologies Used Behind It**:
  - **OpenCV (`cv2.VideoCapture`)**: High-performance video decoding and frame extraction.
  - **HTML5 Video & Canvas API**: Real-time video playback syncing with telemetry overlays on the browser dashboard.
  - **Python `pandas` & NumPy**: Ingestion, cleaning, and fast lookup of timestamp-indexed GPS coordinates.
  - **FastAPI `UploadFile` & Async I/O**: Streamed binary file chunk writing to disk storage (`backend/uploads/`).

---

### 2. Optical Image Quality Inspection & Frame Restoration Agent
- **Feature Overview**:
  Before feeding extracted keyframes into deep learning models, RoadSense automatically audits each frame for blur, low light, and overexposure. Degraded frames undergo dynamic range restoration and edge sharpening to maximize model detection sensitivity in adverse weather or night conditions.
- **Technologies Used Behind It**:
  - **Laplacian Variance Blur Metric**: Computes variance of Laplacian operator $\text{Var}(\nabla^2 I)$ to detect motion blur (`cv2.Laplacian`).
  - **CLAHE (Contrast Limited Adaptive Histogram Equalization)**: Equalizes histogram locally across non-overlapping tiles (`cv2.createCLAHE(clipLimit=3.0, tileGridSize=(8,8))`) to illuminate dark road cavities without overexposing light areas.
  - **Gaussian Blur Unsharp Masking**: Blends high-pass filtered difference layers ($I_{\text{enhanced}} = 1.5 \cdot I - 0.5 \cdot I_{\text{blurred}}$) to sharpen fine crack fissures.
  - **PIL (Pillow) & ImageIO**: Image metadata verification and format conversion.

---

### 3. YOLO Computer Vision Road Distress Detection Agent
- **Feature Overview**:
  Identifies structural road pavement defects in real time, including **Potholes, Alligator Cracks, Longitudinal/Transverse Fissures, and Surface Rutting**. Outputs object bounding box coordinates $[x_1, y_1, x_2, y_2]$, confidence scores, class labels, and risk severity metrics.
- **Technologies Used Behind It**:
  - **Ultralytics YOLO (v8 / v11)**: Fine-tuned convolutional neural network trained specifically on municipal pavement survey datasets (`backend/app/weights/best.pt`).
  - **PyTorch (`torch`)**: GPU/CPU accelerated neural network tensor compute engine.
  - **Thread-Safe Model Lock (`threading.RLock`)**: Prevents race conditions during concurrent API requests by synchronizing YOLO predictions across server threads.
  - **Dynamic Severity Scoring Algorithm**: Combines detection confidence $C$, bounding box surface area ratio $A_{\text{rel}}$, and class weights to classify defects into *Critical Hazard*, *High Risk*, *Medium Hazard*, or *Low Wear*.

---

### 4. 3D Volumetric Depth Profiling & Asphalt Repair Cost Estimator
- **Feature Overview**:
  Reconstructs 3D cavity topography from standard 2D defect frame crops without requiring expensive LiDAR sensors. Measures maximum cavity depth ($\text{cm}$), void volume ($\text{Liters}$), required asphalt fill mass ($\text{kg}$), generates rotatable 3D topographic meshes, and calculates repair material costs in Indian Rupees ($\text{INR}$).
- **Technologies Used Behind It**:
  - **Multi-Scale Morphological Black-Hat Transform**: Applies elliptical structuring kernels at multiple scales ($5\times 5$, $11\times 11$, $21\times 21$) to extract photometric depression shadows.
  - **Photometric Road Background Depression Modeling**: Estimates macro road plane surface using Gaussian kernels ($\sigma = \min(w, h)/6$) and computes relative luminance depression $\Delta I = \max(0, I_{\text{bg}} - I_{\text{road}})$.
  - **Sobel Edge Gradient Tensors**: Computes horizontal ($\mathbf{G}_x$) and vertical ($\mathbf{G}_y$) luminance gradient vectors to accurately trace fracture edges.
  - **Spatial Perimeter Tapering**: Enforces edge zeroing using spatial distance transformation so outer road slab perimeters remain at zero depth elevation.
  - **SciPy & OpenCV Iso-Contours**: Generates 1D cross-sectional depth transects using linear interpolation and draws color-coded isobaths (depth contours) over the frame.
  - **ColorMap TURBO Overlay**: Blends 2D RGB image with TURBO colormap heatmap based on depth opacity mask ($\alpha$).
  - **Volumetric Asphalt Physics Model**:
    $$\text{Mass}_{\text{asphalt}} (\text{kg}) = \text{Volume} (\text{Liters}) \times 2.35 \, (\text{g/cm}^3 \text{ density}) \times 1.15 \, (\text{compaction factor})$$
    $$\text{Cost}_{\text{total}} = (\text{Tonnes} \times \text{Rate}_{\text{asphalt}}) + (\text{Labor Hours} \times \text{Rate}_{\text{labor}}) + \text{Base Dispatch Fee}$$

---

### 5. Interactive AI Voice & Conversational Assistant Agent
- **Feature Overview**:
  A hands-free, voice-activated AI copilot for highway engineers and municipal inspectors. Allows users to query system status, switch dashboard tabs via natural speech, trigger live camera streams, filter map markers by risk level, and ask detailed questions about road health.
- **Technologies Used Behind It**:
  - **Google Gemini AI SDK (`google-genai`)**: Connects to `gemini-2.5-flash` / `gemini-1.5-flash` for multi-modal reasoning and natural language conversational responses.
  - **Web Speech API (`SpeechRecognition` & `SpeechSynthesis`)**: Native browser speech-to-text input and natural text-to-speech audio playback in JS (`frontend/js/voice-agent.js`).
  - **Rule-Based Intent Routing Engine**: Fast, local string match classifier for zero-latency dashboard execution (`NAVIGATE_TAB`, `TRIGGER_CAMERA`, `FILTER_MAP`) prior to LLM fallback.
  - **JavaScript Custom Event Dispatcher**: Triggers DOM layout updates, map re-renders, and camera feeds asynchronously upon receiving intent signals.

---

### 6. 3D Spatial Mapping & Telemetry GIS Visualizer
- **Feature Overview**:
  Plots detected road distresses on an interactive 3D map with color-coded pins (Red = Critical, Amber = Moderate, Cyan = Minor). Clicking a marker renders a pop-up modal showing original frame crops, maximum depth, bounding box preview, and exact reverse-geocoded street location.
- **Technologies Used Behind It**:
  - **Leaflet.js**: Lightweight, high-performance interactive mapping library.
  - **OpenStreetMap (OSM) Nominatim Reverse Geocoding API**: Converts raw GPS coordinates $(\text{Lat}, \text{Lon})$ into human-readable street names, districts, and postal codes.
  - **Leaflet Heatmap Plugin**: Generates spatial defect density heatmaps across municipal road networks.
  - **GeoJSON Data Serialization**: Standardized coordinate serialization passed between FastAPI endpoints and frontend Leaflet layers.

---

### 7. Predictive 12-Month Road Deterioration & Budget Forecast
- **Feature Overview**:
  Simulates future road degradation over 3-month, 6-month, and 12-month horizons based on current defect density, climate stress, and traffic velocity indicators. Displays projected defect expansion curves and estimated municipal maintenance budget requirements.
- **Technologies Used Behind It**:
  - **Deterioration Velocity Modeling**: Calculates rate of crack propagation $D(t) = D_0 \cdot e^{k \cdot t}$, factoring water ingress and freeze-thaw cycles.
  - **Chart.js**: Renderers for interactive multi-line charts, bar graphs, and area curves in the dashboard.
  - **JavaScript Data Synthesis**: Generates zone-wise degradation metrics dynamically.

---

### 8. Automated Municipal Repair Contract & Tender Dispatch Agent
- **Feature Overview**:
  Automatically clusters high-risk road defects within geographic boundaries into official municipal repair work orders (e.g. `CTR-2026-089`). Dispatches automated email notifications with work orders, defect coordinates, asphalt mass estimates, and total budget tenders to contractors.
- **Technologies Used Behind It**:
  - **Python `smtplib` (SMTP_SSL)**: Automated email transmission over SSL port 465 with HTML contract attachments.
  - **Supabase Cloud PostgreSQL DB (`psycopg2` & SQLAlchemy)**: Persistent database storing tender state transitions (`Pending`, `Approved`, `Dispatched`, `Completed`).
  - **SQLite3 Local Database (`roadsense.db`)**: Fallback embedded database for offline or edge deployments.

---

### 9. Repair Quality Check Dual-Screen Scanner & Road Condition Scoring
- **Feature Overview**:
  Performs pre-repair vs. post-repair dual-screen inspection. Audits structural pavement integrity, calculates an aggregate **Road Condition Score** ($0 - 100$), assigns a letter grade ($A$ through $F$), and outputs automated maintenance directives.
- **Technologies Used Behind It**:
  - **Surface Integrity Algorithm**: Evaluates overall surface score $\text{Score} = 0.8 \cdot \text{Integrity} + 0.2 \cdot \text{Quality}$, mapping results into standard municipal grading brackets:
    - **Grade A ($90-100$)**: Excellent Condition
    - **Grade B ($75-89$)**: Good Condition
    - **Grade C ($60-74$)**: Fair Condition
    - **Grade D ($40-59$)**: Poor Condition
    - **Grade F ($<40$)**: Critical Hazard
  - **HTML5 Canvas Dual Sync**: Side-by-side comparative frame viewer with interactive slider.

---

### 10. Glassmorphic Cyber Command Center UI & User Authentication
- **Feature Overview**:
  A futuristic UI design featuring dark cyber aesthetics, glassmorphism, responsive data grids, micro-animations, real-time system logs, voice audio visualizer, user registration, sign-in, and session management.
- **Technologies Used Behind It**:
  - **Vanilla HTML5 & CSS3**: Custom CSS variables, backdrop filters (`backdrop-filter: blur(16px)`), CSS Grid/Flexbox, and keyframe animations.
  - **Vanilla JavaScript (ES6+)**: Zero-dependency frontend architecture modularized across dedicated scripts (`dashboard.js`, `voice-agent.js`, `login.js`, `signin.js`, `landing.js`).
  - **Supabase Authentication**: User credential management and security verification.

---

## 🛠️ Complete Technology Stack Summary Matrix

| Domain | Technology / Library | Version / Spec | Purpose in RoadSense |
| :--- | :--- | :--- | :--- |
| **Backend Framework** | FastAPI | `0.110.0+` | Asynchronous REST API routing & request handling |
| **ASGI Web Server** | Uvicorn | `0.28.0+` | High-performance ASGI server for Python |
| **Computer Vision** | Ultralytics YOLO | `v8 / v11` | Deep learning object detection for road distresses |
| **Deep Learning Framework** | PyTorch | `2.2.0+` | Neural network computation backbone |
| **Image Processing** | OpenCV (`cv2`) | `4.9.0+` | Laplacian blur check, CLAHE, morphological filtering, contours |
| **Scientific Computing** | NumPy & SciPy | `1.26.0+` / `1.12.0+` | Matrix operations, depth profile interpolation, distance maps |
| **Image Utilities** | Pillow (PIL) | `10.2.0+` | Image reading, encoding, base64 data conversion |
| **Generative AI** | Google GenAI SDK | `1.31.0+` | Gemini 2.5 Flash LLM voice assistant & capture advice |
| **Cloud Database** | Supabase (PostgreSQL) | PostgreSQL 15 | Persistent cloud storage for defects, telemetry, contracts |
| **Local Database** | SQLite3 | Embedded | Offline/Edge fallback database (`roadsense.db`) |
| **Database Drivers** | `psycopg2-binary` & SQLAlchemy | `2.9.9+` | Relational database connection pooling & ORM |
| **Email Protocol** | Python `smtplib` | Built-in | Automated contractor work order email dispatch |
| **Frontend Core** | HTML5 / Vanilla CSS3 / JS ES6+ | Modern Standard | Cyber glassmorphic UI dashboard & interactions |
| **Voice Processing** | Web Speech API | W3C Standard | Browser-native speech recognition & text-to-speech voice |
| **Mapping & GIS** | Leaflet.js | `1.9.4+` | Interactive 3D road defect map & coordinate markers |
| **Geocoding** | OpenStreetMap Nominatim | REST API | Reverse geocoding lat/lon to human street addresses |
| **Data Visualization** | Chart.js | `4.x` | Deterioration curves, defect distribution charts |

---

## 🔄 End-to-End Data Processing Pipeline Flow

```
1. Video / Telemetry Ingestion (MP4 / CSV)
   │
2. Frame Extraction & Laplacian Blur / CLAHE Restoration
   │
3. YOLOv8/v11 AI Damage Detection (Bounding Boxes & Confidence)
   │
4. Morphological 3D Depth Profiling & Material Cost Estimator
   │
5. Reverse Geocoding (OSM Nominatim) & Leaflet 3D Map Plotting
   │
6. Geo-Clustering & Automated Repair Contract Generation
   │
7. Contractor Work Order Dispatch via SMTP Email
   │
8. Dashboard HUD & Voice Assistant Updates (Gemini Flash)
```
