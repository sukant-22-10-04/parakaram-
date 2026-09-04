from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import csv

# --------------------------------------------------
# PATHS
# --------------------------------------------------

BASE = Path("model2/calibration")

IMAGES = BASE / "images"
LABELS = BASE / "labels"
DEPTHS = BASE / "depths"

OUTPUT = BASE / "cavity_ground_truth.csv"


# --------------------------------------------------
# SETTINGS
# --------------------------------------------------

# Ignore invalid depth values
MIN_DEPTH = 0
MAX_DEPTH = 60000

# Size of surrounding-road ring
# 61x61 means approximately 30 pixels around the polygon
RING_SIZE = 61


# --------------------------------------------------
# HELPERS
# --------------------------------------------------

def get_depth_file(image_name):
    """
    Convert:

    20250227_135438_color_png.rf.xxxxx.jpg

    into:

    20250227_135438_depth.npy
    """

    prefix = image_name.split("_color_png")[0]

    return DEPTHS / f"{prefix}_depth.npy"


def polygon_from_yolo(label_path, width, height):
    """
    Read YOLO segmentation polygon.

    Format:
    class x1 y1 x2 y2 x3 y3 ...
    """

    text = label_path.read_text().strip()

    if not text:
        return None

    parts = text.split()

    # First value = class
    class_id = int(float(parts[0]))

    # We only want potholes (class 0)
    if class_id != 0:
        return None

    coords = [float(x) for x in parts[1:]]

    if len(coords) < 6 or len(coords) % 2 != 0:
        return None

    points = []

    for i in range(0, len(coords), 2):
        x = coords[i] * width
        y = coords[i + 1] * height
        points.append((x, y))

    return points


def valid_values(values):
    """
    Remove invalid depth values.
    """

    return values[
        (values > MIN_DEPTH) &
        (values < MAX_DEPTH)
    ]


# --------------------------------------------------
# MAIN
# --------------------------------------------------

image_files = sorted(
    list(IMAGES.glob("*.jpg")) +
    list(IMAGES.glob("*.jpeg")) +
    list(IMAGES.glob("*.png"))
)

print("Images found:", len(image_files))

results = []

processed = 0
skipped = 0


for image_path in image_files:

    image_name = image_path.name

    label_path = LABELS / f"{image_path.stem}.txt"

    if not label_path.exists():
        skipped += 1
        continue

    depth_path = get_depth_file(image_name)

    if not depth_path.exists():
        skipped += 1
        continue

    try:

        # ------------------------------------------
        # IMAGE
        # ------------------------------------------

        img = Image.open(image_path)

        width, height = img.size


        # ------------------------------------------
        # DEPTH
        # ------------------------------------------

        depth = np.load(depth_path)

        depth_height, depth_width = depth.shape

        if (width, height) != (depth_width, depth_height):
            skipped += 1
            continue


        # ------------------------------------------
        # POLYGON
        # ------------------------------------------

        polygon = polygon_from_yolo(
            label_path,
            width,
            height
        )

        if polygon is None:
            skipped += 1
            continue


        # ------------------------------------------
        # CREATE POTHOLE MASK
        # ------------------------------------------

        mask = Image.new(
            "L",
            (width, height),
            0
        )

        draw = ImageDraw.Draw(mask)

        draw.polygon(
            polygon,
            fill=255
        )

        pothole_mask = np.array(mask) > 0


        # ------------------------------------------
        # CREATE SURROUNDING ROAD RING
        # ------------------------------------------

        dilated = mask.filter(
            ImageFilter.MaxFilter(RING_SIZE)
        )

        dilated_mask = np.array(dilated) > 0

        road_ring = (
            dilated_mask &
            (~pothole_mask)
        )


        # ------------------------------------------
        # VALID DEPTH
        # ------------------------------------------

        valid_depth = (
            (depth > MIN_DEPTH) &
            (depth < MAX_DEPTH)
        )


        # ------------------------------------------
        # POTHOLE DEPTH
        # ------------------------------------------

        pothole_values = depth[
            pothole_mask &
            valid_depth
        ]

        road_values = depth[
            road_ring &
            valid_depth
        ]


        # Need enough valid pixels
        if len(pothole_values) < 100:
            skipped += 1
            continue

        if len(road_values) < 100:
            skipped += 1
            continue


        # ------------------------------------------
        # ROBUST STATISTICS
        # ------------------------------------------

        pothole_median = float(
            np.median(pothole_values)
        )

        pothole_mean = float(
            np.mean(pothole_values)
        )

        road_median = float(
            np.median(road_values)
        )

        road_mean = float(
            np.mean(road_values)
        )


        # ------------------------------------------
        # CAVITY DEPTH
        # ------------------------------------------

        cavity_depth_median = (
            pothole_median -
            road_median
        )

        cavity_depth_mean = (
            pothole_mean -
            road_mean
        )


        # ------------------------------------------
        # SAVE
        # ------------------------------------------

        results.append({

            "image": image_name,

            "pothole_pixels":
                len(pothole_values),

            "road_pixels":
                len(road_values),

            "pothole_median":
                pothole_median,

            "pothole_mean":
                pothole_mean,

            "road_median":
                road_median,

            "road_mean":
                road_mean,

            "cavity_depth_median":
                cavity_depth_median,

            "cavity_depth_mean":
                cavity_depth_mean
        })


        processed += 1

        if processed % 50 == 0:
            print(
                f"Processed: {processed}"
            )


    except Exception as e:

        print(
            f"Error: {image_name} -> {e}"
        )

        skipped += 1


# --------------------------------------------------
# WRITE CSV
# --------------------------------------------------

fieldnames = [

    "image",

    "pothole_pixels",
    "road_pixels",

    "pothole_median",
    "pothole_mean",

    "road_median",
    "road_mean",

    "cavity_depth_median",
    "cavity_depth_mean"
]


with open(
    OUTPUT,
    "w",
    newline="",
    encoding="utf-8"
) as f:

    writer = csv.DictWriter(
        f,
        fieldnames=fieldnames
    )

    writer.writeheader()

    writer.writerows(results)


# --------------------------------------------------
# SUMMARY
# --------------------------------------------------

print()
print("=" * 60)
print("CAVITY DEPTH EXTRACTION COMPLETE")
print("=" * 60)

print("Processed:", processed)
print("Skipped:", skipped)

print("CSV:", OUTPUT)

if results:

    cavity = np.array([
        r["cavity_depth_median"]
        for r in results
    ])

    print()
    print("Cavity-depth statistics")
    print("-----------------------")

    print(
        "Min:",
        np.min(cavity)
    )

    print(
        "Max:",
        np.max(cavity)
    )

    print(
        "Mean:",
        np.mean(cavity)
    )

    print(
        "Median:",
        np.median(cavity)
    )

    print(
        "P10:",
        np.percentile(cavity, 10)
    )

    print(
        "P90:",
        np.percentile(cavity, 90)
    )