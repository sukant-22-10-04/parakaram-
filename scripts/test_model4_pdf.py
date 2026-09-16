import sys
from pathlib import Path
import json

# Project root
PROJECT_ROOT = Path(__file__).resolve().parent.parent

# Allow imports from model4 folder
sys.path.insert(0, str(PROJECT_ROOT / "model4"))

from model4_organizer import (
    deduplicate,
    cluster_detections,
    build_work_order_clusters
)

from model4_pdf_report import generate_work_order_pdf


# Input data
input_file = PROJECT_ROOT / "model4" / "sample_detections.json"

# Output PDF
output_file = PROJECT_ROOT / "model4" / "WO-001.pdf"


print("Loading detections...")

with open(input_file, "r", encoding="utf-8") as f:
    detections = json.load(f)

print(f"Original detections: {len(detections)}")


print("Removing duplicates...")

deduplicated = deduplicate(detections)

print(f"After deduplication: {len(deduplicated)}")


print("Running DBSCAN clustering...")

clusters = cluster_detections(deduplicated)

print(f"Clusters found: {len(clusters)}")


print("Building Work Orders...")

work_orders = build_work_order_clusters(clusters)

print(f"Work Orders created: {len(work_orders)}")


if work_orders:

    work_order = work_orders[0]

    print()
    print("==============================")
    print(f"Generating PDF: {work_order['cluster_id']}")
    print("==============================")

    generate_work_order_pdf(
        work_order,
        str(output_file)
    )

    print()
    print("PDF generated successfully:")
    print(output_file)

else:
    print("No Work Orders were generated.")