from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle
)


def generate_work_order_pdf(work_order, output_path):
    """
    Generate a municipal Work Order PDF.
    """

    document = SimpleDocTemplate(
        output_path,
        pagesize=A4,
        rightMargin=15 * mm,
        leftMargin=15 * mm,
        topMargin=15 * mm,
        bottomMargin=15 * mm
    )

    styles = getSampleStyleSheet()

    story = []

    # Title
    story.append(
        Paragraph(
            "RoadSense Municipal Work Order",
            styles["Title"]
        )
    )

    story.append(Spacer(1, 8))

    # Basic cluster information
    story.append(
        Paragraph(
            f"<b>Work Order ID:</b> "
            f"{work_order['cluster_id']}",
            styles["Normal"]
        )
    )

    story.append(
        Paragraph(
            f"<b>Centroid:</b> "
            f"{work_order['centroid_lat']:.6f}, "
            f"{work_order['centroid_lon']:.6f}",
            styles["Normal"]
        )
    )

    story.append(
        Paragraph(
            f"<b>Total Defects:</b> "
            f"{work_order['defect_count']}",
            styles["Normal"]
        )
    )

    story.append(
        Paragraph(
            f"<b>Total Estimated Repair Volume:</b> "
            f"{work_order['total_volume_m3']:.4f} m³",
            styles["Normal"]
        )
    )

    story.append(
        Paragraph(
            f"<b>Severity Score:</b> "
            f"{work_order['severity_score']:.4f}",
            styles["Normal"]
        )
    )

    story.append(Spacer(1, 12))

    # Class breakdown
    story.append(
        Paragraph(
            "<b>Class Breakdown</b>",
            styles["Heading2"]
        )
    )

    class_rows = [
        ["Class", "Count"]
    ]

    for class_name, count in work_order[
        "class_breakdown"
    ].items():

        class_rows.append(
            [class_name, str(count)]
        )

    class_table = Table(
        class_rows,
        colWidths=[80 * mm, 30 * mm]
    )

    class_table.setStyle(
        TableStyle(
            [
                (
                    "BACKGROUND",
                    (0, 0),
                    (-1, 0),
                    colors.lightgrey
                ),
                (
                    "GRID",
                    (0, 0),
                    (-1, -1),
                    0.5,
                    colors.black
                ),
                (
                    "FONTNAME",
                    (0, 0),
                    (-1, 0),
                    "Helvetica-Bold"
                ),
                (
                    "ALIGN",
                    (1, 1),
                    (1, -1),
                    "CENTER"
                ),
                (
                    "VALIGN",
                    (0, 0),
                    (-1, -1),
                    "MIDDLE"
                )
            ]
        )
    )

    story.append(class_table)

    story.append(Spacer(1, 15))

    # Detection details
    story.append(
        Paragraph(
            "<b>Detection Details</b>",
            styles["Heading2"]
        )
    )

    detection_rows = [
        [
            "Detection ID",
            "Class",
            "Confidence",
            "Volume (m³)",
            "Timestamp"
        ]
    ]

    for point in work_order["defect_points"]:

        detection_rows.append(
            [
                point["detection_id"],
                point["class_name"],
                f"{point['confidence']:.2f}",
                f"{point.get('volume_m3', 0.0):.4f}",
                point["capture_timestamp"]
            ]
        )

    detection_table = Table(
        detection_rows,
        repeatRows=1,
        colWidths=[
            28 * mm,
            35 * mm,
            25 * mm,
            27 * mm,
            55 * mm
        ]
    )

    detection_table.setStyle(
        TableStyle(
            [
                (
                    "BACKGROUND",
                    (0, 0),
                    (-1, 0),
                    colors.lightgrey
                ),
                (
                    "GRID",
                    (0, 0),
                    (-1, -1),
                    0.5,
                    colors.black
                ),
                (
                    "FONTNAME",
                    (0, 0),
                    (-1, 0),
                    "Helvetica-Bold"
                ),
                (
                    "FONTSIZE",
                    (0, 0),
                    (-1, -1),
                    8
                ),
                (
                    "VALIGN",
                    (0, 0),
                    (-1, -1),
                    "MIDDLE"
                )
            ]
        )
    )

    story.append(detection_table)

    story.append(Spacer(1, 15))

    story.append(
        Paragraph(
            "Generated by RoadSense Model 4 - "
            "The Organizer (Geospatial Clustering)",
            styles["Normal"]
        )
    )

    document.build(story)