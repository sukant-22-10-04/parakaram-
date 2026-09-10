import math
from datetime import datetime

import numpy as np
from sklearn.cluster import DBSCAN


EARTH_RADIUS_M = 6_371_000.0
DEFAULT_CLUSTER_RADIUS_M = 500.0
DEFAULT_MIN_SAMPLES = 2

CLASS_WEIGHTS = {
    "pothole": 3.0,
    "alligator_crack": 2.5,
    "rutting": 2.0,
    "longitudinal_crack": 1.0,
    "transverse_crack": 1.0,
}


def haversine_m(lat1, lon1, lat2, lon2):
    lat1 = math.radians(lat1)
    lon1 = math.radians(lon1)
    lat2 = math.radians(lat2)
    lon2 = math.radians(lon2)

    dlat = lat2 - lat1
    dlon = lon2 - lon1

    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(lat1)
        * math.cos(lat2)
        * math.sin(dlon / 2) ** 2
    )

    c = 2 * math.atan2(
        math.sqrt(a),
        math.sqrt(1 - a)
    )

    return EARTH_RADIUS_M * c


def deduplicate(points):
    if not points:
        return []

    sorted_points = sorted(
        points,
        key=lambda point: point.get("confidence", 0.0),
        reverse=True
    )

    kept = []

    for point in sorted_points:
        duplicate = False

        for existing in kept:
            if point["class_name"] != existing["class_name"]:
                continue

            distance = haversine_m(
                point["latitude"],
                point["longitude"],
                existing["latitude"],
                existing["longitude"]
            )

            if distance >= 3.0:
                continue

            try:
                point_time = datetime.fromisoformat(
                    point["capture_timestamp"]
                )
                existing_time = datetime.fromisoformat(
                    existing["capture_timestamp"]
                )
            except (KeyError, ValueError, TypeError):
                continue

            time_difference = abs(
                (point_time - existing_time).total_seconds()
            )

            if time_difference < 5.0:
                duplicate = True
                break

        if not duplicate:
            kept.append(point)

    return kept


def separate_missing_gps(points):
    valid_points = []
    missing_gps = []

    for point in points:
        latitude = point.get("latitude")
        longitude = point.get("longitude")

        if latitude is None or longitude is None:
            missing_gps.append(point)
            continue

        try:
            latitude = float(latitude)
            longitude = float(longitude)
        except (TypeError, ValueError):
            missing_gps.append(point)
            continue

        if not (-90 <= latitude <= 90):
            missing_gps.append(point)
            continue

        if not (-180 <= longitude <= 180):
            missing_gps.append(point)
            continue

        valid_points.append(point)

    return valid_points, missing_gps


def cluster_detections(
    points,
    cluster_radius_m=DEFAULT_CLUSTER_RADIUS_M,
    min_samples=DEFAULT_MIN_SAMPLES
):
    if not points:
        return []

    coordinates = np.radians(
        [
            [point["latitude"], point["longitude"]]
            for point in points
        ]
    )

    eps_radians = cluster_radius_m / EARTH_RADIUS_M

    model = DBSCAN(
        eps=eps_radians,
        min_samples=min_samples,
        metric="haversine",
        algorithm="ball_tree"
    )

    labels = model.fit_predict(coordinates)

    clusters = {}

    for point, label in zip(points, labels):
        if label == -1:
            cluster_id = f"isolated_{point['detection_id']}"
        else:
            cluster_id = f"cluster_{label}"

        clusters.setdefault(cluster_id, []).append(point)

    return list(clusters.values())


def volume_weight(volume_m3):
    volume_m3 = max(float(volume_m3), 0.0)
    return 1.0 + math.log(1.0 + volume_m3 * 1000.0)


def class_weight(class_name):
    return CLASS_WEIGHTS.get(class_name, 1.0)


def calculate_severity(points):
    return sum(
        class_weight(point.get("class_name", ""))
        * volume_weight(point.get("volume_m3", 0.0))
        for point in points
    )


def calculate_cluster_statistics(points):
    if not points:
        return {
            "centroid_lat": 0.0,
            "centroid_lon": 0.0,
            "defect_count": 0,
            "total_volume_m3": 0.0,
            "severity_score": 0.0,
            "class_breakdown": {}
        }

    centroid_lat = sum(
        point["latitude"]
        for point in points
    ) / len(points)

    centroid_lon = sum(
        point["longitude"]
        for point in points
    ) / len(points)

    total_volume_m3 = sum(
        float(point.get("volume_m3", 0.0))
        for point in points
    )

    class_breakdown = {}

    for point in points:
        class_name = point.get("class_name", "unknown")

        class_breakdown[class_name] = (
            class_breakdown.get(class_name, 0) + 1
        )

    return {
        "centroid_lat": centroid_lat,
        "centroid_lon": centroid_lon,
        "defect_count": len(points),
        "total_volume_m3": total_volume_m3,
        "severity_score": calculate_severity(points),
        "class_breakdown": class_breakdown
    }


def build_work_order_clusters(clusters):
    work_orders = []

    for index, points in enumerate(clusters, start=1):
        statistics = calculate_cluster_statistics(points)

        work_orders.append({
            "cluster_id": f"WO-{index:03d}",
            "defect_points": points,
            "centroid_lat": statistics["centroid_lat"],
            "centroid_lon": statistics["centroid_lon"],
            "severity_score": statistics["severity_score"],
            "defect_count": statistics["defect_count"],
            "total_volume_m3": statistics["total_volume_m3"],
            "class_breakdown": statistics["class_breakdown"]
        })

    return work_orders
