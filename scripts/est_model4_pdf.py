import json

from model4_organizer import (
    deduplicate,
    cluster_detections,
    build_work_order_clusters
)

from model4_pdf_report import generate_work_order_pdf


# Load detections
with open(
    "model4/sample_detections.json",
    "r"
) as f:

    detections = json.load(f)


# Step 1: Deduplicate
unique_detections = deduplicate(
    detections
)


# Step 2: Cluster
clusters = cluster_detections(
    unique_detections
)


# Step 3: Build Work Orders
work_orders = build_work_order_clusters(
    clusters
)


# Step 4: Generate PDFs
for work_order in work_orders:

    output_path = (
        f"model4/"
        f"{work_order['cluster_id']}.pdf"
    )

    generate_work_order_pdf(
        work_order,
        output_path
    )

    print(
        "PDF generated:",
        output_path
    )