from pathlib import Path
import numpy as np
import pandas as pd
from PIL import Image, ImageDraw


# ============================================================
# PATHS
# ============================================================

BASE_DIR = Path("model2/calibration")

IMAGE_DIR = BASE_DIR / "images"
LABEL_DIR = BASE_DIR / "labels"
DEPTH_DIR = BASE_DIR / "depths"

OUTPUT_CSV = BASE_DIR / "calibration_data.csv"


# ============================================================
# CONVERT YOLO SEGMENTATION POLYGON TO PIXEL MASK
# ============================================================

def polygon_to_mask(points, width, height):
    """
    Convert normalized YOLO segmentation polygon coordinates
    into a binary pixel mask.

    YOLO format:
        class x1 y1 x2 y2 x3 y3 ...

    Coordinates are normalized between 0 and 1.
    """

    pixel_points = []

    for i in range(0, len(points), 2):

        x_norm = float(points[i])
        y_norm = float(points[i + 1])

        # Convert normalized coordinates to pixels
        x = int(x_norm * width)
        y = int(y_norm * height)

        # Keep coordinates inside image
        x = max(0, min(width - 1, x))
        y = max(0, min(height - 1, y))

        pixel_points.append((x, y))

    # Create empty mask
    mask = Image.new("L", (width, height), 0)

    # Draw polygon
    draw = ImageDraw.Draw(mask)
    draw.polygon(pixel_points, fill=1)

    return np.array(mask, dtype=bool)


# ============================================================
# READ YOLO SEGMENTATION LABEL
# ============================================================

def extract_polygon_from_label(label_path):
    """
    Read the first YOLO segmentation polygon.

    Expected format:

    class x1 y1 x2 y2 x3 y3 ...

    Returns:
        class_id
        polygon coordinates
    """

    with open(label_path, "r") as f:
        lines = [
            line.strip()
            for line in f
            if line.strip()
        ]

    if not lines:
        return None, None

    # Use first annotated object
    parts = lines[0].split()

    # Need at least:
    # class + 3 points (6 coordinates)
    if len(parts) < 7:
        return None, None

    try:
        class_id = int(parts[0])
        coordinates = parts[1:]
    except ValueError:
        return None, None

    # Polygon must contain pairs of coordinates
    if len(coordinates) < 6 or len(coordinates) % 2 != 0:
        return None, None

    return class_id, coordinates


# ============================================================
# FIND MATCHING DEPTH FILE
# ============================================================

def find_depth_file(image_name):
    """
    Example:

    Image:
    20250227_135438_color_png.rf.XXXX.jpg

    Depth:
    20250227_135438_depth.npy
    """

    timestamp = image_name.split("_color_png")[0]

    depth_path = DEPTH_DIR / f"{timestamp}_depth.npy"

    return depth_path


# ============================================================
# MAIN
# ============================================================

def main():

    print("=" * 60)
    print("CALIBRATION DATA EXTRACTION")
    print("=" * 60)

    # --------------------------------------------------------
    # Find images
    # --------------------------------------------------------

    image_files = sorted(
        IMAGE_DIR.glob("*.jpg")
    )

    print(f"Images found: {len(image_files)}")

    results = []

    skipped = 0

    # ========================================================
    # PROCESS EVERY IMAGE
    # ========================================================

    for index, image_path in enumerate(
        image_files,
        start=1
    ):

        image_name = image_path.name

        # ----------------------------------------------------
        # Matching label
        # ----------------------------------------------------

        label_path = LABEL_DIR / f"{image_path.stem}.txt"

        if not label_path.exists():

            print(
                f"[SKIP] Label missing: "
                f"{image_name}"
            )

            skipped += 1
            continue

        # ----------------------------------------------------
        # Matching depth
        # ----------------------------------------------------

        depth_path = find_depth_file(image_name)

        if not depth_path.exists():

            print(
                f"[SKIP] Depth missing: "
                f"{image_name}"
            )

            skipped += 1
            continue

        # ----------------------------------------------------
        # Read image dimensions
        # ----------------------------------------------------

        try:

            image = Image.open(image_path)

            width, height = image.size

        except Exception as e:

            print(
                f"[SKIP] Image error: "
                f"{image_name} | {e}"
            )

            skipped += 1
            continue

        # ----------------------------------------------------
        # Read segmentation polygon
        # ----------------------------------------------------

        class_id, coordinates = (
            extract_polygon_from_label(
                label_path
            )
        )

        if coordinates is None:

            print(
                f"[SKIP] Invalid polygon: "
                f"{image_name}"
            )

            skipped += 1
            continue

        # ----------------------------------------------------
        # Create polygon mask
        # ----------------------------------------------------

        try:

            mask = polygon_to_mask(
                coordinates,
                width,
                height
            )

        except Exception as e:

            print(
                f"[SKIP] Polygon error: "
                f"{image_name} | {e}"
            )

            skipped += 1
            continue

        # ----------------------------------------------------
        # Load depth map
        # ----------------------------------------------------

        try:

            depth = np.load(depth_path)

        except Exception as e:

            print(
                f"[SKIP] Depth loading error: "
                f"{depth_path.name} | {e}"
            )

            skipped += 1
            continue

        # ----------------------------------------------------
        # Check dimensions
        # ----------------------------------------------------

        if depth.shape != (height, width):

            print(
                f"[SKIP] Shape mismatch: "
                f"{image_name} "
                f"image={width}x{height} "
                f"depth={depth.shape}"
            )

            skipped += 1
            continue

        # ----------------------------------------------------
        # Extract depth values inside polygon
        # ----------------------------------------------------

        polygon_depth = depth[mask]

        # ----------------------------------------------------
        # REMOVE INVALID DEPTH VALUES
        #
        # 0      = invalid / missing depth
        # 65535  = uint16 maximum, treated as invalid
        # ----------------------------------------------------

        valid_depth = polygon_depth[
            (polygon_depth > 0)
            &
            (polygon_depth < 65535)
        ]

        # ----------------------------------------------------
        # Check if valid depth exists
        # ----------------------------------------------------

        if len(valid_depth) == 0:

            print(
                f"[SKIP] No valid depth inside "
                f"polygon: {image_name}"
            )

            skipped += 1
            continue

        # ----------------------------------------------------
        # DEPTH STATISTICS
        # ----------------------------------------------------

        depth_min = float(
            np.min(valid_depth)
        )

        depth_max = float(
            np.max(valid_depth)
        )

        depth_mean = float(
            np.mean(valid_depth)
        )

        depth_median = float(
            np.median(valid_depth)
        )

        # Number of pixels in polygon
        polygon_pixels = int(
            np.sum(mask)
        )

        # Number of valid depth pixels
        valid_pixels = int(
            len(valid_depth)
        )

        # ----------------------------------------------------
        # SAVE RESULT
        # ----------------------------------------------------

        results.append({

            "image": image_name,

            "label": label_path.name,

            "depth_file": depth_path.name,

            "class_id": class_id,

            "image_width": width,

            "image_height": height,

            "polygon_pixels": polygon_pixels,

            "valid_depth_pixels": valid_pixels,

            "depth_min": depth_min,

            "depth_max": depth_max,

            "depth_mean": depth_mean,

            "depth_median": depth_median,
        })

        # ----------------------------------------------------
        # PROGRESS
        # ----------------------------------------------------

        if (
            index % 50 == 0
            or index == len(image_files)
        ):

            print(
                f"Processed {index}/{len(image_files)} "
                f"| Valid samples: {len(results)}"
            )

    # ========================================================
    # CREATE DATAFRAME
    # ========================================================

    df = pd.DataFrame(results)

    # ========================================================
    # SAVE CSV
    # ========================================================

    df.to_csv(
        OUTPUT_CSV,
        index=False
    )

    # ========================================================
    # FINAL REPORT
    # ========================================================

    print()

    print("=" * 60)
    print("DONE")
    print("=" * 60)

    print(
        f"Valid samples : {len(results)}"
    )

    print(
        f"Skipped       : {skipped}"
    )

    print(
        f"CSV saved     : {OUTPUT_CSV}"
    )

    # ========================================================
    # SHOW FIRST 5 ROWS
    # ========================================================

    if len(results) > 0:

        print()

        print("First 5 samples:")

        print(
            df.head().to_string(
                index=False
            )
        )


# ============================================================
# RUN
# ============================================================

if __name__ == "__main__":
    main()