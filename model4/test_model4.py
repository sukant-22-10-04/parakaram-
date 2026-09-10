import json

from model4_organizer import (
    deduplicate,
    cluster_detections,
    build_work_order_clusters
)


with open("model4/sample_detections.json", "r") as f:
    detections = json.load(f)


print("Before deduplication:", len(detections))

unique_detections = deduplicate(detections)

print("After deduplication:", len(unique_detections))


print("\nRemaining detections:")

for d in unique_detections:
    print(
        d["detection_id"],
        "|",
        d["class_name"],
        "| confidence:",
        d["confidence"]
    )


print("\nRunning DBSCAN clustering...")

clusters = cluster_detections(
    unique_detections
)

print("Number of clusters:", len(clusters))


for cluster_id, points in clusters.items():

    print(f"\nCluster {cluster_id}:")

    for point in points:
        print(
            " ",
            point["detection_id"],
            "|",
            point["class_name"],
            "|",
            point["latitude"],
            point["longitude"]
        )


print("\nCalculating Work Order statistics...")

work_orders = build_work_order_clusters(
    clusters
)


for work_order in work_orders:

    print("\n==============================")
    print(
        "Work Order:",
        work_order["cluster_id"]
    )
    print("==============================")

    print(
        "Centroid:",
        work_order["centroid_lat"],
        work_order["centroid_lon"]
    )

    print(
        "Defect count:",
        work_order["defect_count"]
    )

    print(
        "Total volume:",
        work_order["total_volume_m3"],
        "m3"
    )

    print(
        "Severity score:",
        round(
            work_order["severity_score"],
            4
        )
    )

    print(
        "Class breakdown:",
        work_order["class_breakdown"]
    )