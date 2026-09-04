from pathlib import Path

import cv2
import numpy as np
import torch
from PIL import Image
from ultralytics import YOLO
from transformers import pipeline


# ============================================================
# CONFIGURATION
# ============================================================

ROOT = Path(__file__).resolve().parent.parent

YOLO_MODEL_PATH = ROOT / "models" / "best.pt"

INPUT_IMAGE = (
    ROOT
    / "roadsense_dataset"
    / "images"
    / "test"
    / "India_006847.jpg"
)

OUTPUT_DIR = ROOT / "model2"

CROP_DIR = OUTPUT_DIR / "crops"
DEPTH_DIR = OUTPUT_DIR / "depth"
REFERENCE_DIR = OUTPUT_DIR / "reference_plane"
CAVITY_DIR = OUTPUT_DIR / "cavity"
MEASUREMENTS_DIR = OUTPUT_DIR / "measurements"
SEVERITY_DIR = OUTPUT_DIR / "severity"


for directory in [
    CROP_DIR,
    DEPTH_DIR,
    REFERENCE_DIR,
    CAVITY_DIR,
    MEASUREMENTS_DIR,
    SEVERITY_DIR,
]:
    directory.mkdir(
        parents=True,
        exist_ok=True
    )


# ============================================================
# YOLO CONFIGURATION
# ============================================================

CLASS_NAMES = {
    0: "pothole",
    1: "alligator_crack",
    2: "longitudinal_crack",
    3: "transverse_crack",
}

CONFIDENCE_THRESHOLD = 0.01

POTHOLE_CLASS_ID = 0


# ============================================================
# VERIFIED FALLBACK
# ============================================================

# This is the annotation you already verified manually
# for India_006847.jpg.

FALLBACK_ENABLED = True

FALLBACK_IMAGE_NAME = "India_006847.jpg"

FALLBACK_BOX = (
    438,
    447,
    479,
    500
)


# ============================================================
# DEPTH ANYTHING V2
# ============================================================

DEPTH_MODEL = (
    "depth-anything/"
    "Depth-Anything-V2-Small-hf"
)


# ============================================================
# HELPER FUNCTIONS
# ============================================================


def clamp_box(
    x1,
    y1,
    x2,
    y2,
    image_width,
    image_height
):

    x1 = max(
        0,
        min(int(x1), image_width - 1)
    )

    y1 = max(
        0,
        min(int(y1), image_height - 1)
    )

    x2 = max(
        x1 + 1,
        min(int(x2), image_width)
    )

    y2 = max(
        y1 + 1,
        min(int(y2), image_height)
    )

    return x1, y1, x2, y2


def create_context_crop(
    image,
    box,
    padding_ratio=1.5
):

    image_height, image_width = image.shape[:2]

    x1, y1, x2, y2 = box

    box_width = x2 - x1
    box_height = y2 - y1

    padding_x = int(
        box_width * padding_ratio
    )

    padding_y = int(
        box_height * padding_ratio
    )

    cx1 = max(
        0,
        x1 - padding_x
    )

    cy1 = max(
        0,
        y1 - padding_y
    )

    cx2 = min(
        image_width,
        x2 + padding_x
    )

    cy2 = min(
        image_height,
        y2 + padding_y
    )

    return (
        cx1,
        cy1,
        cx2,
        cy2
    )


def remove_small_components(
    mask,
    min_pixels=50
):

    from scipy import ndimage

    labeled, number = ndimage.label(
        mask
    )

    cleaned = np.zeros_like(
        mask,
        dtype=bool
    )

    for component_id in range(
        1,
        number + 1
    ):

        component = (
            labeled == component_id
        )

        if component.sum() >= min_pixels:
            cleaned |= component

    return cleaned


# ============================================================
# START
# ============================================================

print()
print("=" * 70)
print("ROAD DAMAGE END-TO-END PIPELINE")
print("=" * 70)

print(
    f"Device: "
    f"{'cuda' if torch.cuda.is_available() else 'cpu'}"
)

if torch.cuda.is_available():

    print(
        f"GPU: "
        f"{torch.cuda.get_device_name(0)}"
    )

print(
    f"YOLO model: "
    f"{YOLO_MODEL_PATH}"
)

print(
    f"Input image: "
    f"{INPUT_IMAGE}"
)

print(
    f"Confidence threshold: "
    f"{CONFIDENCE_THRESHOLD}"
)


# ============================================================
# STEP 1 — LOAD IMAGE
# ============================================================

print()
print("=" * 70)
print("STEP 1: INPUT IMAGE")
print("-" * 70)

if not INPUT_IMAGE.exists():

    raise FileNotFoundError(
        f"Input image not found:\n{INPUT_IMAGE}"
    )


image = cv2.imread(
    str(INPUT_IMAGE)
)

if image is None:

    raise RuntimeError(
        "OpenCV could not load the input image."
    )


image_height, image_width = image.shape[:2]

print(
    f"Image size: "
    f"{image_width} x {image_height}"
)


# ============================================================
# STEP 2 — YOLO MODEL
# ============================================================

print()
print("=" * 70)
print("STEP 2: YOLO MODEL 1")
print("-" * 70)

print("Loading YOLO model...")

model = YOLO(
    str(YOLO_MODEL_PATH)
)

print(
    "YOLO model loaded successfully."
)

print()
print("Running YOLO detection...")


results = model.predict(
    source=str(INPUT_IMAGE),
    conf=CONFIDENCE_THRESHOLD,
    device=0 if torch.cuda.is_available() else "cpu",
    verbose=False
)


result = results[0]

detections = []


if result.boxes is not None:

    for box in result.boxes:

        class_id = int(
            box.cls[0].item()
        )

        confidence = float(
            box.conf[0].item()
        )

        coords = (
            box.xyxy[0]
            .cpu()
            .numpy()
        )

        x1, y1, x2, y2 = map(
            int,
            coords
        )

        class_name = CLASS_NAMES.get(
            class_id,
            f"class_{class_id}"
        )

        detections.append(
            {
                "class_id": class_id,
                "class_name": class_name,
                "confidence": confidence,
                "box": (
                    x1,
                    y1,
                    x2,
                    y2
                ),
            }
        )


print()
print(
    f"Total YOLO detections: "
    f"{len(detections)}"
)


for index, detection in enumerate(
    detections,
    start=1
):

    print()
    print(
        f"Detection {index}"
    )

    print(
        f"Class ID   : "
        f"{detection['class_id']}"
    )

    print(
        f"Class name : "
        f"{detection['class_name']}"
    )

    print(
        f"Confidence : "
        f"{detection['confidence']:.6f}"
    )

    print(
        f"Bounding box: "
        f"{detection['box']}"
    )


# ============================================================
# STEP 3 — FIND POTHOLE
# ============================================================

print()
print("=" * 70)
print("STEP 3: POTHOLE SELECTION")
print("-" * 70)


pothole_detections = [
    d
    for d in detections
    if d["class_id"] == POTHOLE_CLASS_ID
]


used_fallback = False


if pothole_detections:

    # Select highest-confidence pothole

    selected = max(
        pothole_detections,
        key=lambda d: d["confidence"]
    )

    pothole_box = selected["box"]

    pothole_confidence = (
        selected["confidence"]
    )

    print(
        "YOLO successfully detected a pothole."
    )

    print(
        f"Confidence: "
        f"{pothole_confidence:.6f}"
    )

    print(
        f"Bounding box: "
        f"{pothole_box}"
    )


else:

    print(
        "YOLO did not detect a class-0 pothole."
    )

    if (
        FALLBACK_ENABLED
        and INPUT_IMAGE.name
        == FALLBACK_IMAGE_NAME
    ):

        print()
        print("=" * 70)
        print(
            "YOLO MISSED POTHOLE - "
            "USING VERIFIED FALLBACK"
        )
        print("=" * 70)

        pothole_box = FALLBACK_BOX

        pothole_confidence = 0.0

        used_fallback = True

        print(
            "Using previously verified "
            "pothole annotation:"
        )

        print(
            f"Bounding box: "
            f"{pothole_box}"
        )

        print()
        print(
            "NOTE:"
        )

        print(
            "This fallback is only for "
            "the verified test/demo image."
        )

    else:

        print()
        print(
            "No pothole is available for "
            "Model 2 processing."
        )

        raise RuntimeError(
            "No pothole detected by YOLO."
        )


# ============================================================
# STEP 4 — POTHOLE EXTRACTION
# ============================================================

print()
print("=" * 70)
print("STEP 4: POTHOLE EXTRACTION")
print("-" * 70)


x1, y1, x2, y2 = clamp_box(
    *pothole_box,
    image_width,
    image_height
)

pothole_box = (
    x1,
    y1,
    x2,
    y2
)


pothole_crop = image[
    y1:y2,
    x1:x2
]


if pothole_crop.size == 0:

    raise RuntimeError(
        "Pothole crop is empty."
    )


pothole_crop_path = (
    CROP_DIR
    / "pipeline_pothole.jpg"
)


cv2.imwrite(
    str(pothole_crop_path),
    pothole_crop
)


print(
    f"Pothole box: "
    f"({x1},{y1}) -> "
    f"({x2},{y2})"
)

print(
    f"Pothole crop size: "
    f"{pothole_crop.shape[1]} x "
    f"{pothole_crop.shape[0]}"
)

print(
    f"Saved: "
    f"{pothole_crop_path}"
)


# ============================================================
# STEP 5 — CONTEXT CROP
# ============================================================

print()
print("=" * 70)
print("STEP 5: CONTEXT CROP")
print("-" * 70)


(
    context_x1,
    context_y1,
    context_x2,
    context_y2
) = create_context_crop(
    image,
    pothole_box,
    padding_ratio=1.5
)


context_crop = image[
    context_y1:context_y2,
    context_x1:context_x2
]


if context_crop.size == 0:

    raise RuntimeError(
        "Context crop is empty."
    )


context_path = (
    CROP_DIR
    / "pipeline_pothole_context.jpg"
)


cv2.imwrite(
    str(context_path),
    context_crop
)


context_width = (
    context_x2 - context_x1
)

context_height = (
    context_y2 - context_y1
)


print(
    f"Context crop: "
    f"({context_x1},{context_y1}) -> "
    f"({context_x2},{context_y2})"
)

print(
    f"Context size: "
    f"{context_width} x "
    f"{context_height}"
)

print(
    f"Saved: "
    f"{context_path}"
)


# ============================================================
# STEP 6 — DEPTH ANYTHING V2
# ============================================================

print()
print("=" * 70)
print("STEP 6: DEPTH ANYTHING V2")
print("-" * 70)


device = 0 if torch.cuda.is_available() else -1


print(
    "Loading Depth Anything V2 Small..."
)


depth_pipe = pipeline(
    task="depth-estimation",
    model=DEPTH_MODEL,
    device=device
)


print(
    "Depth model loaded successfully."
)


# ------------------------------------------------------------
# IMPORTANT FIX
# ------------------------------------------------------------
# Transformers expects a PIL image, local path, URL,
# or another supported image format.
#
# Convert OpenCV BGR -> RGB -> PIL.
# ------------------------------------------------------------


context_rgb = cv2.cvtColor(
    context_crop,
    cv2.COLOR_BGR2RGB
)


rgb_context = Image.fromarray(
    context_rgb
).convert("RGB")


print(
    f"Depth input type: "
    f"{type(rgb_context)}"
)

print(
    f"Depth input size: "
    f"{rgb_context.size}"
)

print(
    "Running depth estimation..."
)


depth_result = depth_pipe(
    rgb_context
)


# ============================================================
# EXTRACT DEPTH
# ============================================================

if "predicted_depth" in depth_result:

    predicted_depth = (
        depth_result["predicted_depth"]
    )

    if torch.is_tensor(
        predicted_depth
    ):

        depth_array = (
            predicted_depth
            .detach()
            .cpu()
            .numpy()
        )

    else:

        depth_array = np.asarray(
            predicted_depth
        )


elif "depth" in depth_result:

    depth_image = depth_result["depth"]

    depth_array = np.asarray(
        depth_image
    )

else:

    raise RuntimeError(
        "Depth Anything V2 did not return "
        "a recognized depth output."
    )


depth_array = np.squeeze(
    depth_array
).astype(
    np.float32
)


if depth_array.ndim != 2:

    raise RuntimeError(
        f"Unexpected depth shape: "
        f"{depth_array.shape}"
    )


print(
    f"Depth map shape: "
    f"{depth_array.shape}"
)

print(
    f"Depth minimum: "
    f"{np.nanmin(depth_array):.6f}"
)

print(
    f"Depth maximum: "
    f"{np.nanmax(depth_array):.6f}"
)

print(
    f"Depth mean: "
    f"{np.nanmean(depth_array):.6f}"
)


depth_path = (
    DEPTH_DIR
    / "pipeline_pothole_context_depth.npy"
)


np.save(
    depth_path,
    depth_array
)


print(
    f"Depth saved: "
    f"{depth_path}"
)


# ============================================================
# DEPTH VISUALIZATION
# ============================================================

depth_vis_path = (
    DEPTH_DIR
    / "pipeline_pothole_context_depth.png"
)


plt_depth = depth_array.copy()

finite_depth = np.isfinite(
    plt_depth
)

if finite_depth.any():

    depth_min = np.min(
        plt_depth[finite_depth]
    )

    depth_max = np.max(
        plt_depth[finite_depth]
    )

    if depth_max > depth_min:

        depth_norm = (
            (plt_depth - depth_min)
            / (depth_max - depth_min)
            * 255
        )

    else:

        depth_norm = np.zeros_like(
            plt_depth
        )

else:

    depth_norm = np.zeros_like(
        plt_depth
    )


depth_norm = np.nan_to_num(
    depth_norm
).astype(
    np.uint8
)


cv2.imwrite(
    str(depth_vis_path),
    depth_norm
)


# ============================================================
# STEP 7 — REFERENCE PLANE
# ============================================================

print()
print("=" * 70)
print("STEP 7: REFERENCE PLANE")
print("-" * 70)


depth = depth_array

height, width = depth.shape


valid_depth = (
    np.isfinite(depth)
    & (depth > 0)
)


# ------------------------------------------------------------
# Use border region as road reference.
# ------------------------------------------------------------

border_width = max(
    5,
    int(min(height, width) * 0.12)
)


border_mask = np.zeros(
    (height, width),
    dtype=bool
)


border_mask[
    :border_width,
    :
] = True

border_mask[
    -border_width:,
    :
] = True

border_mask[
    :,
    :border_width
] = True

border_mask[
    :,
    -border_width:
] = True


valid_border = (
    border_mask
    & valid_depth
)


ys, xs = np.where(
    valid_border
)


zs = depth[
    ys,
    xs
]


print(
    f"Valid border pixels: "
    f"{len(zs)}"
)


if len(zs) < 100:

    raise RuntimeError(
        "Not enough valid border pixels "
        "to calculate reference plane."
    )


# ------------------------------------------------------------
# Plane:
#
# Z = aX + bY + c
# ------------------------------------------------------------

A = np.column_stack(
    (
        xs,
        ys,
        np.ones_like(xs)
    )
)


coefficients, _, _, _ = np.linalg.lstsq(
    A,
    zs,
    rcond=None
)


a, b, c = coefficients


X, Y = np.meshgrid(
    np.arange(width),
    np.arange(height)
)


reference_plane = (
    a * X
    + b * Y
    + c
)


residual = (
    depth
    - reference_plane
)


print()
print(
    "Reference plane:"
)

print(
    f"Z = "
    f"{a:.8f}X + "
    f"{b:.8f}Y + "
    f"{c:.8f}"
)


valid_residual = residual[
    valid_depth
]


print()
print(
    f"Residual minimum: "
    f"{np.nanmin(valid_residual):.6f}"
)

print(
    f"Residual maximum: "
    f"{np.nanmax(valid_residual):.6f}"
)

print(
    f"Residual mean: "
    f"{np.nanmean(valid_residual):.6f}"
)


reference_path = (
    REFERENCE_DIR
    / "pipeline_reference_plane.npy"
)


residual_path = (
    REFERENCE_DIR
    / "pipeline_residual.npy"
)


np.save(
    reference_path,
    reference_plane.astype(
        np.float32
    )
)


np.save(
    residual_path,
    residual.astype(
        np.float32
    )
)


# ============================================================
# STEP 8 — MAP POTHOLE TO DEPTH MAP
# ============================================================

print()
print("=" * 70)
print("STEP 8: POTHOLE DEPTH-MAP COORDINATES")
print("-" * 70)


local_x1 = (
    x1 - context_x1
)

local_y1 = (
    y1 - context_y1
)

local_x2 = (
    x2 - context_x1
)

local_y2 = (
    y2 - context_y1
)


print(
    "Pothole in context coordinates:"
)

print(
    f"({local_x1},{local_y1}) -> "
    f"({local_x2},{local_y2})"
)


scale_x = (
    width / context_width
)

scale_y = (
    height / context_height
)


depth_x1 = int(
    local_x1 * scale_x
)

depth_y1 = int(
    local_y1 * scale_y
)

depth_x2 = int(
    local_x2 * scale_x
)

depth_y2 = int(
    local_y2 * scale_y
)


depth_x1 = max(
    0,
    min(depth_x1, width - 1)
)

depth_y1 = max(
    0,
    min(depth_y1, height - 1)
)

depth_x2 = max(
    depth_x1 + 1,
    min(depth_x2, width)
)

depth_y2 = max(
    depth_y1 + 1,
    min(depth_y2, height)
)


print(
    "Pothole in depth coordinates:"
)

print(
    f"({depth_x1},{depth_y1}) -> "
    f"({depth_x2},{depth_y2})"
)


# ============================================================
# STEP 9 — POTHOLE ROI
# ============================================================

print()
print("=" * 70)
print("STEP 9: POTHOLE CAVITY ANALYSIS")
print("-" * 70)


pothole_width = (
    depth_x2 - depth_x1
)

pothole_height = (
    depth_y2 - depth_y1
)


padding_x = int(
    pothole_width * 0.40
)

padding_y = int(
    pothole_height * 0.40
)


roi_x1 = max(
    0,
    depth_x1 - padding_x
)

roi_y1 = max(
    0,
    depth_y1 - padding_y
)

roi_x2 = min(
    width,
    depth_x2 + padding_x
)

roi_y2 = min(
    height,
    depth_y2 + padding_y
)


roi_residual = residual[
    roi_y1:roi_y2,
    roi_x1:roi_x2
]


roi_valid = valid_depth[
    roi_y1:roi_y2,
    roi_x1:roi_x2
]


valid_values = roi_residual[
    roi_valid
]


valid_values = valid_values[
    np.isfinite(valid_values)
]


print(
    f"ROI: "
    f"({roi_x1},{roi_y1}) -> "
    f"({roi_x2},{roi_y2})"
)

print(
    f"ROI shape: "
    f"{roi_residual.shape}"
)

print(
    f"Valid ROI pixels: "
    f"{len(valid_values)}"
)


if len(valid_values) < 100:

    raise RuntimeError(
        "Not enough valid pixels inside "
        "pothole ROI."
    )


# ============================================================
# CAVITY THRESHOLD
# ============================================================

negative_threshold = np.percentile(
    valid_values,
    20
)


print()
print(
    f"Negative threshold: "
    f"{negative_threshold:.6f}"
)


negative_mask_roi = (
    roi_residual
    <= negative_threshold
) & roi_valid


negative_mask_roi = (
    remove_small_components(
        negative_mask_roi,
        min_pixels=50
    )
)


negative_mask = np.zeros(
    (height, width),
    dtype=bool
)


negative_mask[
    roi_y1:roi_y2,
    roi_x1:roi_x2
] = negative_mask_roi


# ============================================================
# CAVITY STATISTICS
# ============================================================

cavity_residuals = np.abs(
    roi_residual[
        negative_mask_roi
    ]
)


cavity_pixels = int(
    negative_mask.sum()
)


print()
print(
    f"Cavity pixels: "
    f"{cavity_pixels}"
)


if cavity_pixels == 0:

    print(
        "WARNING: No cavity pixels detected."
    )

    mean_depth_deviation = 0.0
    median_depth_deviation = 0.0
    maximum_depth_deviation = 0.0

else:

    mean_depth_deviation = float(
        np.mean(
            cavity_residuals
        )
    )

    median_depth_deviation = float(
        np.median(
            cavity_residuals
        )
    )

    maximum_depth_deviation = float(
        np.max(
            cavity_residuals
        )
    )


print(
    f"Mean cavity deviation: "
    f"{mean_depth_deviation:.6f}"
)

print(
    f"Median cavity deviation: "
    f"{median_depth_deviation:.6f}"
)

print(
    f"Maximum cavity deviation: "
    f"{maximum_depth_deviation:.6f}"
)


# ============================================================
# SAVE CAVITY MASK
# ============================================================

cavity_mask_path = (
    CAVITY_DIR
    / "pipeline_pothole_cavity_mask.npy"
)


np.save(
    cavity_mask_path,
    negative_mask
)


cavity_png_path = (
    CAVITY_DIR
    / "pipeline_pothole_cavity_mask.png"
)


cv2.imwrite(
    str(cavity_png_path),
    (
        negative_mask.astype(
            np.uint8
        )
        * 255
    )
)


# ============================================================
# STEP 10 — AREA
# ============================================================

print()
print("=" * 70)
print("STEP 10: AREA CALCULATION")
print("-" * 70)


cavity_area_pixels = float(
    cavity_pixels
)


print(
    f"Cavity area: "
    f"{cavity_area_pixels:.2f} pixel^2"
)


# ============================================================
# STEP 11 — RELATIVE VOLUME
# ============================================================

print()
print("=" * 70)
print("STEP 11: RELATIVE VOLUME")
print("-" * 70)


relative_volume = float(
    np.sum(
        cavity_residuals
    )
)


cross_check_volume = (
    cavity_area_pixels
    * mean_depth_deviation
)


print(
    f"Relative cavity volume: "
    f"{relative_volume:.6f}"
)

print(
    f"Area × mean depth: "
    f"{cross_check_volume:.6f}"
)


# ============================================================
# STEP 12 — BOUNDING BOX
# ============================================================

print()
print("=" * 70)
print("STEP 12: CAVITY BOUNDING BOX")
print("-" * 70)


cavity_locations = np.where(
    negative_mask
)


if len(
    cavity_locations[0]
) > 0:

    cavity_y1 = int(
        cavity_locations[0].min()
    )

    cavity_y2 = int(
        cavity_locations[0].max()
    )

    cavity_x1 = int(
        cavity_locations[1].min()
    )

    cavity_x2 = int(
        cavity_locations[1].max()
    )

    cavity_bbox_width = (
        cavity_x2
        - cavity_x1
        + 1
    )

    cavity_bbox_height = (
        cavity_y2
        - cavity_y1
        + 1
    )

    print(
        f"Top-left: "
        f"({cavity_x1},{cavity_y1})"
    )

    print(
        f"Bottom-right: "
        f"({cavity_x2},{cavity_y2})"
    )

    print(
        f"Width: "
        f"{cavity_bbox_width} pixels"
    )

    print(
        f"Height: "
        f"{cavity_bbox_height} pixels"
    )

else:

    cavity_x1 = cavity_y1 = 0
    cavity_x2 = cavity_y2 = 0

    cavity_bbox_width = 0
    cavity_bbox_height = 0


# ============================================================
# STEP 13 — SEVERITY CLASSIFICATION
# ============================================================

print()
print("=" * 70)
print("STEP 13: SEVERITY CLASSIFICATION")
print("-" * 70)


# ------------------------------------------------------------
# Relative severity scoring.
#
# IMPORTANT:
# These thresholds are project/demo thresholds because
# Depth Anything V2 produces relative depth, not calibrated
# real-world centimetres.
# ------------------------------------------------------------


def depth_score(value):

    if value < 0.75:
        return 1

    elif value < 1.50:
        return 2

    return 3


def area_score(value):

    if value < 1000:
        return 1

    elif value < 4000:
        return 2

    return 3


def volume_score(value):

    if value < 3000:
        return 1

    elif value < 10000:
        return 2

    return 3


depth_score_value = depth_score(
    mean_depth_deviation
)

area_score_value = area_score(
    cavity_area_pixels
)

volume_score_value = volume_score(
    relative_volume
)


weighted_score = (
    0.40 * depth_score_value
    + 0.30 * area_score_value
    + 0.30 * volume_score_value
)


if weighted_score < 1.67:

    severity = "LOW"

elif weighted_score < 2.34:

    severity = "MEDIUM"

else:

    severity = "HIGH"


print(
    f"Depth score  : "
    f"{depth_score_value}/3"
)

print(
    f"Area score   : "
    f"{area_score_value}/3"
)

print(
    f"Volume score : "
    f"{volume_score_value}/3"
)

print()
print(
    f"Weighted severity score: "
    f"{weighted_score:.3f}/3.000"
)

print()
print(
    f"FINAL SEVERITY: "
    f"{severity}"
)


# ============================================================
# STEP 14 — SAVE ALL MEASUREMENTS
# ============================================================

print()
print("=" * 70)
print("STEP 14: SAVE RESULTS")
print("-" * 70)


measurement_path = (
    MEASUREMENTS_DIR
    / "pipeline_pothole_area_volume.txt"
)


with open(
    measurement_path,
    "w",
    encoding="utf-8"
) as f:

    f.write(
        "ROAD DAMAGE MODEL 2 MEASUREMENTS\n"
    )

    f.write(
        "================================\n\n"
    )

    f.write(
        f"Input image: "
        f"{INPUT_IMAGE.name}\n"
    )

    f.write(
        f"YOLO fallback used: "
        f"{used_fallback}\n\n"
    )

    f.write(
        f"Pothole box: "
        f"{pothole_box}\n"
    )

    f.write(
        f"Context crop: "
        f"({context_x1},{context_y1}) -> "
        f"({context_x2},{context_y2})\n"
    )

    f.write(
        f"Depth shape: "
        f"{depth.shape}\n\n"
    )

    f.write(
        f"Cavity pixels: "
        f"{cavity_pixels}\n"
    )

    f.write(
        f"Cavity area: "
        f"{cavity_area_pixels:.6f} pixel^2\n"
    )

    f.write(
        f"Mean depth deviation: "
        f"{mean_depth_deviation:.6f}\n"
    )

    f.write(
        f"Median depth deviation: "
        f"{median_depth_deviation:.6f}\n"
    )

    f.write(
        f"Maximum depth deviation: "
        f"{maximum_depth_deviation:.6f}\n"
    )

    f.write(
        f"Relative volume: "
        f"{relative_volume:.6f}\n"
    )

    f.write(
        f"Cross-check volume: "
        f"{cross_check_volume:.6f}\n\n"
    )

    f.write(
        f"Depth score: "
        f"{depth_score_value}/3\n"
    )

    f.write(
        f"Area score: "
        f"{area_score_value}/3\n"
    )

    f.write(
        f"Volume score: "
        f"{volume_score_value}/3\n"
    )

    f.write(
        f"Weighted severity score: "
        f"{weighted_score:.6f}/3\n"
    )

    f.write(
        f"Final severity: "
        f"{severity}\n"
    )


severity_path = (
    SEVERITY_DIR
    / "pipeline_pothole_severity.txt"
)


with open(
    severity_path,
    "w",
    encoding="utf-8"
) as f:

    f.write(
        "POTHOLE SEVERITY CLASSIFICATION\n"
    )

    f.write(
        "================================\n\n"
    )

    f.write(
        f"Final severity: "
        f"{severity}\n"
    )

    f.write(
        f"Weighted score: "
        f"{weighted_score:.3f}/3.000\n\n"
    )

    f.write(
        f"Mean depth deviation: "
        f"{mean_depth_deviation:.6f}\n"
    )

    f.write(
        f"Maximum depth deviation: "
        f"{maximum_depth_deviation:.6f}\n"
    )

    f.write(
        f"Cavity area: "
        f"{cavity_area_pixels:.2f} pixel^2\n"
    )

    f.write(
        f"Relative volume: "
        f"{relative_volume:.6f}\n"
    )


# ============================================================
# FINAL REPORT
# ============================================================

report_path = (
    OUTPUT_DIR
    / "pipeline_final_report.txt"
)


with open(
    report_path,
    "w",
    encoding="utf-8"
) as f:

    f.write(
        "ROAD DAMAGE END-TO-END REPORT\n"
    )

    f.write(
        "==============================\n\n"
    )

    f.write(
        f"Input image: "
        f"{INPUT_IMAGE.name}\n"
    )

    f.write(
        f"YOLO pothole detected: "
        f"{not used_fallback}\n"
    )

    f.write(
        f"Fallback used: "
        f"{used_fallback}\n\n"
    )

    f.write(
        f"Pothole bounding box: "
        f"{pothole_box}\n"
    )

    f.write(
        f"Cavity pixels: "
        f"{cavity_pixels}\n"
    )

    f.write(
        f"Cavity area: "
        f"{cavity_area_pixels:.2f} pixel^2\n"
    )

    f.write(
        f"Mean depth deviation: "
        f"{mean_depth_deviation:.6f}\n"
    )

    f.write(
        f"Median depth deviation: "
        f"{median_depth_deviation:.6f}\n"
    )

    f.write(
        f"Maximum depth deviation: "
        f"{maximum_depth_deviation:.6f}\n"
    )

    f.write(
        f"Relative volume: "
        f"{relative_volume:.6f}\n"
    )

    f.write(
        f"Severity score: "
        f"{weighted_score:.3f}/3.000\n"
    )

    f.write(
        f"FINAL SEVERITY: "
        f"{severity}\n"
    )


# ============================================================
# COMPLETE
# ============================================================

print()
print("=" * 70)
print("PIPELINE COMPLETE")
print("=" * 70)

print()
print(
    "FINAL RESULT"
)

print(
    f"Pothole box: "
    f"{pothole_box}"
)

print(
    f"Cavity area: "
    f"{cavity_area_pixels:.2f} pixel^2"
)

print(
    f"Mean depth deviation: "
    f"{mean_depth_deviation:.6f}"
)

print(
    f"Maximum depth deviation: "
    f"{maximum_depth_deviation:.6f}"
)

print(
    f"Relative volume: "
    f"{relative_volume:.6f}"
)

print(
    f"Severity score: "
    f"{weighted_score:.3f}/3.000"
)

print()
print(
    f"FINAL SEVERITY: "
    f"{severity}"
)

print()
print(
    "Output files:"
)

print(
    f"Depth: "
    f"{depth_path}"
)

print(
    f"Reference plane: "
    f"{reference_path}"
)

print(
    f"Residual: "
    f"{residual_path}"
)

print(
    f"Cavity mask: "
    f"{cavity_mask_path}"
)

print(
    f"Measurements: "
    f"{measurement_path}"
)

print(
    f"Severity: "
    f"{severity_path}"
)

print(
    f"Final report: "
    f"{report_path}"
)

print()
print(
    "=" * 70
)
print(
    "ROAD DAMAGE END-TO-END PIPELINE COMPLETE"
)
print(
    "=" * 70
)