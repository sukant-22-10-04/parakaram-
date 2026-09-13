import csv
from datetime import datetime
from pathlib import Path
from typing import Optional, List, Dict, Any


GPS_FILE = Path(__file__).with_name("gps_data.csv")


def get_gps_file_path() -> Path:
    return GPS_FILE


def load_gps_data() -> List[Dict[str, Any]]:
    if not GPS_FILE.exists():
        return []

    gps_data = []

    try:
        with GPS_FILE.open("r", newline="", encoding="utf-8") as file:
            reader = csv.DictReader(file)
            for row in reader:
                if not row or "timestamp" not in row or "latitude" not in row or "longitude" not in row:
                    continue
                try:
                    ts_str = row["timestamp"].strip()
                    # Support ISO formats and standard format
                    try:
                        ts = datetime.strptime(ts_str, "%Y-%m-%d %H:%M:%S")
                    except ValueError:
                        ts = datetime.fromisoformat(ts_str)

                    gps_data.append({
                        "timestamp": ts,
                        "latitude": float(row["latitude"]),
                        "longitude": float(row["longitude"])
                    })
                except (ValueError, TypeError):
                    continue
    except Exception as error:
        print(f"Error reading GPS CSV: {error}")

    return gps_data


def _ensure_ends_with_newline():
    if GPS_FILE.exists() and GPS_FILE.stat().st_size > 0:
        with GPS_FILE.open("rb+") as f:
            f.seek(-1, 2)
            last_char = f.read(1)
            if last_char not in (b"\n", b"\r"):
                f.write(b"\n")


def append_gps_point(latitude: float, longitude: float, timestamp: Optional[datetime] = None) -> Dict[str, Any]:
    """
    Appends a new GPS coordinate record to gps_data.csv.
    Creates the file and header if not present.
    """
    if timestamp is None:
        timestamp = datetime.now()

    time_str = timestamp.strftime("%Y-%m-%d %H:%M:%S") if isinstance(timestamp, datetime) else str(timestamp)
    lat_val = round(float(latitude), 6)
    lon_val = round(float(longitude), 6)

    file_exists = GPS_FILE.exists() and GPS_FILE.stat().st_size > 0
    if file_exists:
        _ensure_ends_with_newline()

    with GPS_FILE.open("a", newline="", encoding="utf-8") as file:
        writer = csv.writer(file)
        if not file_exists:
            writer.writerow(["timestamp", "latitude", "longitude"])
        writer.writerow([time_str, lat_val, lon_val])

    return {
        "timestamp": time_str,
        "latitude": lat_val,
        "longitude": lon_val
    }


def append_gps_batch(records: List[Dict[str, Any]]) -> int:
    """
    Appends multiple GPS records to gps_data.csv.
    """
    if not records:
        return 0

    file_exists = GPS_FILE.exists() and GPS_FILE.stat().st_size > 0
    if file_exists:
        _ensure_ends_with_newline()
    added = 0

    with GPS_FILE.open("a", newline="", encoding="utf-8") as file:
        writer = csv.writer(file)
        if not file_exists:
            writer.writerow(["timestamp", "latitude", "longitude"])
            file_exists = True

        for rec in records:
            try:
                lat = round(float(rec["latitude"]), 6)
                lon = round(float(rec["longitude"]), 6)
                ts = rec.get("timestamp")
                if isinstance(ts, datetime):
                    time_str = ts.strftime("%Y-%m-%d %H:%M:%S")
                elif isinstance(ts, str) and ts:
                    time_str = ts
                else:
                    time_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

                writer.writerow([time_str, lat, lon])
                added += 1
            except Exception:
                continue

    return added


def find_nearest_location(video_timestamp, gps_data):
    if not gps_data:
        return {
            "timestamp": video_timestamp,
            "latitude": 22.5724,
            "longitude": 88.3636
        }

    nearest_point = min(
        gps_data,
        key=lambda point: abs(
            point["timestamp"] - video_timestamp
        )
    )

    return nearest_point