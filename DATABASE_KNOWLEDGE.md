# 🗄️ RoadSense AI — Database Architecture & Schema Knowledge Base

Welcome! This document provides a comprehensive, easy-to-read explanation of the **RoadSense AI** database. It is designed so that anyone—whether a developer, teammate, or project reviewer—can quickly understand how data is stored, structured, and processed.

---

## 📌 1. High-Level System Overview

**RoadSense AI** is an intelligent road infrastructure diagnostic platform. It ingests video feeds from dashcams, uses **YOLO Computer Vision** to detect road surface defects (like potholes and cracks), performs **3D Volumetric Depth Profiling**, tracks vehicle movement via **GPS Telemetry**, and generates **Contractor Dispatch Work Orders**.

The database acts as the central repository storing:
1. **User Accounts & Authentication** (`users`)
2. **Detected Road Defects & 3D Depth Measurements** (`road_damages`)
3. **Live GPS Telemetry Logs** (`gps_telemetry`)
4. **Contractor Work Orders & Tenders** (`dispatch_orders`)

---

## ⚙️ 2. Dual-Database Hybrid Architecture

RoadSense AI features a resilient dual-database design:

* **Primary Cloud Database**: **Supabase PostgreSQL**
  * Connects over SSL/TCP when internet access is available.
  * Facilitates centralized, multi-user real-time data sync.
* **Offline Fallback Database**: **Local SQLite** (`backend/app/roadsense.db`)
  * Activated automatically if cloud connection fails or when operating offline in remote field surveys.
  * Ensures zero data loss.

---

## 📊 3. Database Schema & Table Definitions

### 1. `users` Table
Stores registered system users, dashboard operators, and municipal administrators.

| Column Name | Postgres Type | SQLite Type | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `BIGSERIAL` | `INTEGER` | `PRIMARY KEY` | Auto-incrementing unique user identifier. |
| `name` | `VARCHAR(255)` | `TEXT` | `NOT NULL` | Full name of the registered user. |
| `email` | `VARCHAR(255)` | `TEXT` | `UNIQUE, NOT NULL` | User email address (login username). |
| `password` | `VARCHAR(255)` | `TEXT` | `NOT NULL` | Hashed password string. |
| `created_at` | `TIMESTAMP WITH TZ` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | Account creation timestamp. |

---

### 2. `road_damages` Table (Core Table)
Stores every detected pothole/defect, including AI model confidence, 3D cavity depth calculations, asphalt repair requirements, coordinates, and visual heatmap links.

| Column Name | Postgres Type | SQLite Type | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(64)` | `TEXT` | `PRIMARY KEY` | Unique ID for the damage detection (e.g. `dmg_1726074123_491`). |
| `defect_class` | `VARCHAR(64)` | `TEXT` | `NOT NULL` | Defect category (`Pothole`, `Longitudinal Crack`, `Alligator Crack`, etc.). |
| `severity` | `VARCHAR(32)` | `TEXT` | `NOT NULL` | Severity rating (`Low`, `Medium`, `High`, `Critical`). |
| `confidence` | `FLOAT` | `REAL` | `NOT NULL` | AI detection confidence score (e.g. `0.94` = 94%). |
| `max_depth_cm` | `FLOAT` | `REAL` | `DEFAULT 0.0` | Peak cavity depth in centimeters from 3D depth map. |
| `mean_depth_cm` | `FLOAT` | `REAL` | `DEFAULT 0.0` | Average cavity depth in centimeters across defect area. |
| `volume_liters` | `FLOAT` | `REAL` | `DEFAULT 0.0` | Calculated defect cavity volume in Liters. |
| `asphalt_kg` | `FLOAT` | `REAL` | `DEFAULT 0.0` | Required asphalt repair material in kilograms (~2.3 kg/L). |
| `latitude` | `FLOAT` | `REAL` | `NULLABLE` | GPS Latitude coordinate of defect. |
| `longitude` | `FLOAT` | `REAL` | `NULLABLE` | GPS Longitude coordinate of defect. |
| `address` | `TEXT` | `TEXT` | `NULLABLE` | Reverse-geocoded street address. |
| `frame_name` | `VARCHAR(128)` | `TEXT` | `NULLABLE` | Filename of source video frame. |
| `image_url` | `TEXT` | `TEXT` | `NULLABLE` | Path/URL to annotated image frame. |
| `depth_heatmap_url` | `TEXT` | `TEXT` | `NULLABLE` | Path/URL to 3D depth heatmap visualizer image. |
| `box_json` | `TEXT` | `TEXT` | `NULLABLE` | Normalized bounding box coordinates `[ymin, xmin, ymax, xmax]`. |
| `created_at` | `TIMESTAMP WITH TZ` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | Time defect was detected & recorded. |

---

### 3. `gps_telemetry` Table
Stores continuous GPS telemetry streaming from the inspection vehicle or dashcam.

| Column Name | Postgres Type | SQLite Type | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `INTEGER` | `PRIMARY KEY` | Auto-incrementing log entry ID. |
| `latitude` | `FLOAT` | `REAL` | `NOT NULL` | Current vehicle latitude. |
| `longitude` | `FLOAT` | `REAL` | `NOT NULL` | Current vehicle longitude. |
| `accuracy` | `FLOAT` | `REAL` | `NULLABLE` | GPS signal precision radius (in meters). |
| `source` | `VARCHAR(64)` | `TEXT` | `DEFAULT 'live'` | Data origin (`live`, `simulation`, `gpx`). |
| `timestamp` | `TIMESTAMP WITH TZ` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | GPS measurement timestamp. |

---

### 4. `dispatch_orders` Table
Stores generated contractor tenders and municipal work dispatches.

| Column Name | Postgres Type | SQLite Type | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(64)` | `TEXT` | `PRIMARY KEY` | Unique work order ID (e.g., `DISPATCH-20260911-001`). |
| `payload` | `JSONB` | `TEXT` | `NOT NULL` | JSON object containing tender details, grouped defects, costs, and repair status. |
| `created_at` | `TIMESTAMP WITH TZ` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | Creation date of work order. |

---

## 🔄 4. Data Flow Walkthrough

```mermaid
flowchart TD
    A[Dashcam & GPS Ingestion] --> B[gps_telemetry Table]
    A --> C[YOLO Defect Detector & Depth Engine]
    C --> D[road_damages Table]
    D --> E[Interactive Map Dashboard]
    D --> F[Generate Contractor Tenders]
    F --> G[dispatch_orders Table]
```

1. **Ingestion**: Vehicle streams GPS pings to `gps_telemetry`.
2. **AI Inference**: Backend detects defects, computes 3D cavity volume & required asphalt mass, and writes records into `road_damages`.
3. **Visualization**: Dashboard reads `road_damages` to display markers and depth heatmaps.
4. **Dispatch**: Operator creates repair dispatches which get formatted into JSON payloads in `dispatch_orders`.

---

## 💡 Quick Tips for Teammates

* **Viewing Local Data**: You can inspect the SQLite file at `backend/app/roadsense.db` using any SQLite Viewer (like DB Browser for SQLite or VS Code SQLite extension).
* **Connecting to Cloud**: Set `host`, `database`, `user`, and `password` in `backend/.env` to point to Supabase.
* **Adding New Fields**: If adding a new column to `road_damages`, update both PostgreSQL and SQLite sections in `backend/app/main.py` -> `ensure_all_supabase_tables()`.
