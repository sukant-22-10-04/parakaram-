from math import radians, sin, cos, sqrt, atan2
from typing import List, Dict, Any


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    earth_radius_km = 6371.0

    dlat = radians(lat2 - lat1)
    dlon = radians(lon2 - lon1)

    a = (
        sin(dlat / 2) ** 2
        + cos(radians(lat1))
        * cos(radians(lat2))
        * sin(dlon / 2) ** 2
    )

    return earth_radius_km * 2 * atan2(sqrt(a), sqrt(1 - a))


def _severity_score(defects: List[Dict[str, Any]]) -> float:
    if not defects:
        return 0.0

    high = sum(
        1 for d in defects
        if "high" in str(d.get("severity", "")).lower()
    )

    medium = sum(
        1 for d in defects
        if "medium" in str(d.get("severity", "")).lower()
    )

    total = len(defects)

    score = ((high * 1.0) + (medium * 0.6)) / total * 25

    return min(score, 25.0)


def _depth_score(defects: List[Dict[str, Any]]) -> float:
    if not defects:
        return 0.0

    depths = [
        float(d.get("max_depth_cm", 0) or 0)
        for d in defects
    ]

    average_depth = sum(depths) / len(depths)

    return min(average_depth / 10.0, 1.0) * 20


def _volume_score(defects: List[Dict[str, Any]]) -> float:
    if not defects:
        return 0.0

    total_volume = sum(
        float(d.get("volume_liters", 0) or 0)
        for d in defects
    )

    return min(total_volume / 100.0, 1.0) * 15


def _density_score(defects: List[Dict[str, Any]]) -> float:
    return min(len(defects) / 5.0, 1.0) * 40


def calculate_risk_score(defects: List[Dict[str, Any]]) -> float:
    score = (
        _density_score(defects)
        + _severity_score(defects)
        + _depth_score(defects)
        + _volume_score(defects)
    )

    return round(min(score, 100.0), 2)


def get_risk_level(score: float) -> str:
    if score >= 70:
        return "CRITICAL"
    if score >= 45:
        return "HIGH"
    if score >= 25:
        return "MEDIUM"
    return "LOW"


def build_hotspots(
    damages: List[Dict[str, Any]],
    radius_km: float = 0.5
) -> List[Dict[str, Any]]:

    valid_damages = []

    for damage in damages:
        try:
            lat = float(damage.get("latitude"))
            lon = float(damage.get("longitude"))

            if -90 <= lat <= 90 and -180 <= lon <= 180:
                valid_damages.append(damage)
        except (TypeError, ValueError):
            continue

    clusters: List[List[Dict[str, Any]]] = []

    for damage in valid_damages:
        lat = float(damage["latitude"])
        lon = float(damage["longitude"])

        assigned = False

        for cluster in clusters:
            centroid_lat = sum(
                float(d["latitude"]) for d in cluster
            ) / len(cluster)

            centroid_lon = sum(
                float(d["longitude"]) for d in cluster
            ) / len(cluster)

            distance = haversine_km(
                lat,
                lon,
                centroid_lat,
                centroid_lon
            )

            if distance <= radius_km:
                cluster.append(damage)
                assigned = True
                break

        if not assigned:
            clusters.append([damage])

    hotspots = []

    for index, cluster in enumerate(clusters, start=1):
        if not cluster:
            continue

        centroid_lat = sum(
            float(d["latitude"]) for d in cluster
        ) / len(cluster)

        centroid_lon = sum(
            float(d["longitude"]) for d in cluster
        ) / len(cluster)

        risk_score = calculate_risk_score(cluster)
        risk_level = get_risk_level(risk_score)

        depths = [
            float(d.get("max_depth_cm", 0) or 0)
            for d in cluster
        ]

        volumes = [
            float(d.get("volume_liters", 0) or 0)
            for d in cluster
        ]

        classes = {}

        for damage in cluster:
            class_name = str(
                damage.get("class", "Unknown")
            )

            classes[class_name] = classes.get(class_name, 0) + 1

        max_radius = 0.0

        for damage in cluster:
            distance = haversine_km(
                centroid_lat,
                centroid_lon,
                float(damage["latitude"]),
                float(damage["longitude"])
            )

            max_radius = max(max_radius, distance)

        hotspots.append({
            "hotspot_id": f"HS-{index:03d}",
            "latitude": round(centroid_lat, 6),
            "longitude": round(centroid_lon, 6),
            "defect_count": len(cluster),
            "risk_score": risk_score,
            "risk_level": risk_level,
            "average_depth_cm": round(
                sum(depths) / len(depths),
                2
            ),
            "maximum_depth_cm": round(
                max(depths),
                2
            ),
            "total_volume_liters": round(
                sum(volumes),
                2
            ),
            "radius_km": round(max_radius, 3),
            "defect_classes": classes,
            "defect_ids": [
                d.get("id", f"DMG-{i + 1:03d}")
                for i, d in enumerate(cluster)
            ]
        })

    hotspots.sort(
        key=lambda x: x["risk_score"],
        reverse=True
    )

    return hotspots