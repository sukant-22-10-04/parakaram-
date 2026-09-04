from pathlib import Path

import cv2
import torch
from ultralytics import YOLO
from transformers import AutoImageProcessor, AutoModelForDepthEstimation


# ============================================================
# CONFIGURATION
# ============================================================

IMAGE_PATH = Path(
    "roadsense_dataset/images/test/India_000710.jpg"
)

YOLO_MODEL_PATH = Path("models/best.pt")

DEPTH_MODEL_NAME = "depth-anything/Depth-Anything-V2-Small-hf"

OUTPUT_DIR = Path("runs/model2_test")
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"


# ============================================================
# 1. LOAD MODELS
# ============================================================

print("=" * 60)
print("RoadSense Model 1 → Model 2 Test")
print("=" * 60)

print(f"\nDevice: {DEVICE}")

if torch.cuda.is_available():
    print(f"GPU: {torch.cuda.get_device_name(0)}")

print("\nLoading YOLO Model 1...")
yolo = YOLO(str(YOLO_MODEL_PATH))

print("Loading Depth Anything V2...")
processor = AutoImageProcessor.from_pretrained(DEPTH_MODEL_NAME)

depth_model = AutoModelForDepthEstimation.from_pretrained(
    DEPTH_MODEL_NAME
).to(DEVICE)

depth_model.eval()

print("✅ Both models loaded.")


# ============================================================
# 2. LOAD IMAGE
# ============================================================

print("\nLoading image:")
print(IMAGE_PATH)

image = cv2.imread(str(IMAGE_PATH))

if image is None:
    raise FileNotFoundError(
        f"Could not load image: {IMAGE_PATH}"
    )

print(
    f"Image size: {image.shape[1]} x {image.shape[0]}"
)


# ============================================================
# 3. MODEL 1 — YOLO DETECTION
# ============================================================

print("\nRunning Model 1 (YOLO)...")

results = yolo.predict(
    source=image,

    # Changed from 0.25 → 0.10
    # This allows lower-confidence detections
    # to be passed to Model 2.
    conf=0.10,

    device=0 if DEVICE == "cuda" else "cpu",
    verbose=False,
)

result = results[0]

boxes = result.boxes

print(f"Detections found: {len(boxes)}")


if len(boxes) == 0:
    print("\n⚠️ No detections found in this image.")
    print("Try another image from the test dataset.")
    raise SystemExit


# ============================================================
# 4. PROCESS EACH DETECTION
# ============================================================

for detection_index, box in enumerate(boxes):

    x1, y1, x2, y2 = (
        box.xyxy[0]
        .cpu()
        .numpy()
        .astype(int)
    )

    confidence = float(box.conf[0])
    class_id = int(box.cls[0])

    class_name = result.names[class_id]

    print("\n" + "-" * 60)
    print(f"Detection #{detection_index + 1}")
    print(f"Class: {class_name}")
    print(f"Confidence: {confidence:.3f}")

    print(
        f"Bounding box: "
        f"({x1}, {y1}) → ({x2}, {y2})"
    )


    # ========================================================
    # 4A. CROP YOLO BOUNDING BOX
    # ========================================================

    crop = image[y1:y2, x1:x2]

    if crop.size == 0:
        print("⚠️ Empty crop. Skipping.")
        continue

    crop_height, crop_width = crop.shape[:2]

    print(
        f"Crop size: "
        f"{crop_width} x {crop_height}"
    )

    if min(crop.shape[:2]) < 20:
        print(
            "⚠️ Crop smaller than 20x20. Skipping."
        )
        continue


    # ========================================================
    # 4B. SAVE YOLO CROP
    # ========================================================

    crop_path = OUTPUT_DIR / (
        f"detection_{detection_index + 1}_"
        f"{class_name}_crop.jpg"
    )

    cv2.imwrite(
        str(crop_path),
        crop
    )

    print(
        f"Crop saved: {crop_path}"
    )


    # ========================================================
    # 5. MODEL 2 — DEPTH ANYTHING V2
    # ========================================================

    print(
        "\nRunning Model 2 "
        "(Depth Anything V2)..."
    )

    rgb_crop = cv2.cvtColor(
        crop,
        cv2.COLOR_BGR2RGB
    )

    inputs = processor(
        images=rgb_crop,
        return_tensors="pt"
    ).to(DEVICE)

    with torch.no_grad():
        outputs = depth_model(**inputs)

    predicted_depth = outputs.predicted_depth


    # ========================================================
    # 6. RESIZE DEPTH MAP TO CROP SIZE
    # ========================================================

    depth_map = torch.nn.functional.interpolate(
        predicted_depth.unsqueeze(1),
        size=crop.shape[:2],
        mode="bicubic",
        align_corners=False,
    ).squeeze().cpu().numpy()


    # ========================================================
    # 7. NORMALIZE DEPTH MAP FOR VISUALIZATION
    # ========================================================

    depth_normalized = cv2.normalize(
        depth_map,
        None,
        0,
        255,
        cv2.NORM_MINMAX,
    ).astype("uint8")


    # ========================================================
    # 8. SAVE DEPTH MAP
    # ========================================================

    depth_path = OUTPUT_DIR / (
        f"detection_{detection_index + 1}_"
        f"{class_name}_depth.png"
    )

    cv2.imwrite(
        str(depth_path),
        depth_normalized
    )

    print(
        f"Depth map saved: {depth_path}"
    )

    print(
        f"Depth map shape: {depth_map.shape}"
    )

    print(
        f"Relative depth range: "
        f"{depth_map.min():.4f} → "
        f"{depth_map.max():.4f}"
    )


# ============================================================
# DONE
# ============================================================

print("\n" + "=" * 60)
print("✅ Model 1 → Model 2 test completed!")
print("=" * 60)

print("\nOutput directory:")
print(OUTPUT_DIR)