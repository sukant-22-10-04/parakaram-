# RoadSense AI — Intelligent Pavement & Road Health Monitoring System

RoadSense AI is an end-to-end intelligent road infrastructure diagnostic and management platform. It combines YOLO computer vision, optical frame restoration (CLAHE + unsharp masking), continuous GPS spatial mapping, 3D volumetric depth analysis, automated repair cost estimations, and automated smart contractor tender generation.

---

## 📁 Repository Structure

```
fresh_start/
├── backend/
│   ├── app/
│   │   ├── agent/                 # Core AI agent, tools, depth analyzer
│   │   │   ├── agent.py           # YOLO inference & multi-modal reasoning
│   │   │   ├── depth_analyzer.py  # 3D depth profiling & material cost estimation
│   │   │   └── tools.py           # Optical frame inspection & CLAHE filters
│   │   ├── gps/                   # Telemetry & GPS tracking
│   │   │   ├── gps_reader.py      # GPS data parsing & coordinate interpolation
│   │   │   ├── video_gps.py       # Video timeline GPS syncing
│   │   │   └── gps_data.csv       # Live telemetry log
│   │   ├── weights/               # Trained neural network weights
│   │   │   └── best.pt            # Fine-tuned YOLO road defect model
│   │   └── main.py                # FastAPI backend & Supabase DB integration
│   ├── uploads/                   # Media ingestion storage
│   ├── requirements.txt           # Python dependencies
│   └── .env                       # Supabase & service configuration
├── frontend/
│   ├── html/
│   │   ├── landing.html           # Public landing showcase
│   │   ├── signin.html            # User registration & email verification
│   │   ├── login.html             # User authentication portal
│   │   └── dashboard.html         # Main RoadSense Command Center
│   ├── css/
│   │   ├── landing.css
│   │   ├── signin.css
│   │   ├── login.css
│   │   └── dashboard.css          # Glassmorphic cyber theme & animations
│   └── js/
│       ├── landing.js
│       ├── signin.js
│       ├── login.js
│       ├── dashboard.js           # Live map, charts, dashcam video & telemetry
│       └── voice-agent.js         # Interactive AI voice assistant
├── sample_data/
│   └── videos/                    # Sample road survey footage
├── .gitignore                     # Standard repository exclusions
└── README.md                      # Project documentation
```

---

## 🚀 Quickstart Guide

### 1. Backend Setup & Dependencies
Ensure Python 3.10+ is installed.

```bash
cd backend
pip install -r requirements.txt
```

### 2. Environment Configuration (`backend/.env`)
Ensure your Supabase connection parameters are set:
```env
host=aws-0-ap-northeast-1.pooler.supabase.com
port=5432
database=postgres
user=postgres.your_supabase_user
password=your_supabase_password
email=your_email@gmail.com
email_password=your_app_password
```

### 3. Launching the Backend Server
```bash
cd backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 4. Accessing the Application
- **Landing Page**: `http://127.0.0.1:8000/`
- **User Registration**: `http://127.0.0.1:8000/signin.html`
- **User Sign In**: `http://127.0.0.1:8000/login.html`
- **Main Command Dashboard**: `http://127.0.0.1:8000/dashboard.html`

---

## 🛠️ Key Capabilities
- **Real-Time Dashcam & GPS Ingestion**: Records video while synchronizing real-time GPS telemetry points.
- **YOLO Pothole & Defect Detection**: Detects cracks, potholes, and severe surface degradation with confidence scoring.
- **Optical Pavement Restoration**: Automated dynamic range equalization, CLAHE contrast boost, and edge unsharp filters.
- **Interactive 3D Depth Map**: Reconstructs defect cavity volumes to calculate asphalt repair mass and material cost.
- **Automated Repair Contracts**: Generates contractor tenders with municipal specifications and budget estimates.
- **Supabase PostgreSQL Cloud Storage**: Persistent, real-time database tracking for all registered users, defects, and telemetry logs.
