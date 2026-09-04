from pathlib import Path
import numpy as np
import pandas as pd
from PIL import Image
import torch

from transformers import AutoImageProcessor, AutoModelForDepthEstimation


# ============================================================
# PATHS
# ============================================================

BASE = Path("model2/calibration")

IMAGE_DIR = BASE / "images"
DEPTH_DIR = BASE / "depths"
LABEL_DIR = BASE / "labels"

GT_CSV = BASE / "cavity_ground_truth_quality.csv"
OUTPUT_CSV = BASE / "depth_anything_calibration.csv"


# ============================================================
# LOAD DEPTH ANYTHING V2
# ============================================================

MODEL_NAME = "depth-anything/Depth-Anything-V2-Small-hf"

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

print("=" * 60)
print("DEPTH ANYTHING V2 CALIBRATION")
print("=" * 60)
print("Device:", device)

if torch.cuda.is_available():
    print("GPU:", torch.cuda.get_device_name(0))

print()
print("Loading model...")

processor = AutoImageProcessor.from_pretrained(MODEL_NAME)
model = AutoModelForDepthEstimation.from_pretrained(MODEL_NAME)

model.to(device)
model.eval()

print("Model loaded successfully.")
print()


# ============================================================
# LOAD GROUND TRUTH
# ============================================================

df = pd.read_csv(GT_CSV)

# Only use good positive samples
df = df[
    (df["cavity_depth_median"] > 0)
    & (df["cavity_depth_median"] <= 150)
].copy()

print("Usable calibration samples:", len(df))
print()


# ============================================================
# HELPER: FIND DEPTH FILE
# ============================================================

def find_depth_file(image_name):
    """
    Example:

    Image:
    20250227_135438_color_png.rf.984e...jpg

    Depth:
    20250227_135438_depth.npy
    """

    stem = Path(image_name).stem

    prefix = stem.split("_color_png")[0]

    matches = list(DEPTH_DIR.glob(prefix + "_depth.npy"))

    if not matches:
        return None

    return matches[0]


# ============================================================
# PROCESS ONE IMAGE
# ============================================================

results = []

total = len(df)

for index, row in enumerate(df.itertuples(index=False), start=1):

    image_name = row.image

    image_path = IMAGE_DIR / image_name

    if not image_path.exists():
        print(f"[{index}/{total}] IMAGE MISSING: {image_name}")
        continue

    depth_file = find_depth_file(image_name)

    if depth_file is None:
        print(f"[{index}/{total}] DEPTH FILE MISSING: {image_name}")
        continue

    try:

        # ----------------------------------------------------
        # Load image
        # ----------------------------------------------------

        image = Image.open(image_path).convert("RGB")

        image_width, image_height = image.size

        # ----------------------------------------------------
        # Load YOLO segmentation label
        # ----------------------------------------------------

        label_path = LABEL_DIR / (Path(image_name).stem + ".txt")

        if not label_path.exists():
            print(f"[{index}/{total}] LABEL MISSING: {image_name}")
            continue

        label = None

        with open(label_path, "r") as f:
            for line in f:

                parts = line.strip().split()

                if not parts:
                    continue

                # class 0 = pothole
                if int(parts[0]) == 0:
                    label = parts
                    break

        if label is None:
            print(f"[{index}/{total}] NO POTHOLE: {image_name}")
            continue

        # ----------------------------------------------------
        # Polygon coordinates
        # ----------------------------------------------------

        coords = np.array(
            [float(x) for x in label[1:]],
            dtype=np.float32
        ).reshape(-1, 2)

        coords[:, 0] *= image_width
        coords[:, 1] *= image_height

        # ----------------------------------------------------
        # Run Depth Anything V2
        # ----------------------------------------------------

        inputs = processor(
            images=image,
            return_tensors="pt"
        )

        inputs = {
            k: v.to(device)
            for k, v in inputs.items()
        }

        with torch.no_grad():
            outputs = model(**inputs)

        predicted_depth = outputs.predicted_depth

        # Resize depth to original image resolution
        predicted_depth = torch.nn.functional.interpolate(
            predicted_depth.unsqueeze(1),
            size=(image_height, image_width),
            mode="bicubic",
            align_corners=False
        ).squeeze()

        depth = predicted_depth.cpu().numpy()

        # ----------------------------------------------------
        # Polygon mask
        # ----------------------------------------------------

        import cv2

        mask = np.zeros(
            (image_height, image_width),
            dtype=np.uint8
        )

        polygon = np.round(coords).astype(np.int32)

        cv2.fillPoly(
            mask,
            [polygon],
            1
        )

        pothole_mask = mask.astype(bool)

        # ----------------------------------------------------
        # Create surrounding road ring
        # ----------------------------------------------------

        kernel = np.ones(
            (61, 61),
            dtype=np.uint8
        )

        dilated = cv2.dilate(
            mask,
            kernel
        )

        ring = (
            (dilated > 0)
            & (~pothole_mask)
        )

        # ----------------------------------------------------
        # Extract valid depth values
        # ----------------------------------------------------

        pothole_values = depth[pothole_mask]
        road_values = depth[ring]

        pothole_values = pothole_values[
            np.isfinite(pothole_values)
        ]

        road_values = road_values[
            np.isfinite(road_values)
        ]

        if len(pothole_values) < 20 or len(road_values) < 50:
            print(f"[{index}/{total}] INSUFFICIENT DEPTH: {image_name}")
            continue

        # ----------------------------------------------------
        # Robust statistics
        # ----------------------------------------------------

        pothole_median = float(
            np.median(pothole_values)
        )

        road_median = float(
            np.median(road_values)
        )

        # ----------------------------------------------------
        # Depth Anything cavity
        # ----------------------------------------------------

        # DA-V2 predicts relative inverse depth.
        # Therefore we use the magnitude of the difference
        # between pothole and surrounding road.

        relative_cavity_depth = abs(
            pothole_median - road_median
        )

        # ----------------------------------------------------
        # Save
        # ----------------------------------------------------

        results.append({
            "image": image_name,

            "ground_truth_cavity":
                float(row.cavity_depth_median),

            "da_pothole_median":
                pothole_median,

            "da_road_median":
                road_median,

            "da_relative_cavity":
                relative_cavity_depth,

            "pothole_pixels":
                int(np.sum(pothole_mask)),

            "road_pixels":
                int(np.sum(ring))
        })

        print(
            f"[{index}/{total}] "
            f"{image_name} | "
            f"GT={row.cavity_depth_median:.1f} | "
            f"DA={relative_cavity_depth:.4f}"
        )

    except Exception as e:

        print(
            f"[{index}/{total}] ERROR: "
            f"{image_name} -> {e}"
        )


# ============================================================
# SAVE RESULTS
# ============================================================

result_df = pd.DataFrame(results)

result_df.to_csv(
    OUTPUT_CSV,
    index=False
)

print()
print("=" * 60)
print("CALIBRATION COMPLETE")
print("=" * 60)
print("Images processed:", len(result_df))
print("Output:", OUTPUT_CSV)

if len(result_df) > 0:

    print()
    print(result_df.head(10).to_string(index=False))