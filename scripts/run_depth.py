from pathlib import Path

import numpy as np
import torch
from PIL import Image
from transformers import AutoImageProcessor, AutoModelForDepthEstimation


# --------------------------------------------------
# Paths
# --------------------------------------------------
IMAGE_PATH = Path("model2/crops/pothole_0_context.jpg")
OUTPUT_DIR = Path("model2/depth")
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)


# --------------------------------------------------
# Device
# --------------------------------------------------
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

print(f"Using device: {device}")

if device.type == "cuda":
    print(f"GPU: {torch.cuda.get_device_name(0)}")


# --------------------------------------------------
# Load Depth Anything V2
# --------------------------------------------------
MODEL_NAME = "depth-anything/Depth-Anything-V2-Small-hf"

print("\nLoading Depth Anything V2 Small...")

processor = AutoImageProcessor.from_pretrained(MODEL_NAME)
model = AutoModelForDepthEstimation.from_pretrained(MODEL_NAME)

model.to(device)
model.eval()

print("Model loaded successfully.")


# --------------------------------------------------
# Load context crop
# --------------------------------------------------
print(f"\nLoading image: {IMAGE_PATH}")

image = Image.open(IMAGE_PATH).convert("RGB")

print(f"Image size: {image.size}")


# --------------------------------------------------
# Run depth estimation
# --------------------------------------------------
inputs = processor(
    images=image,
    return_tensors="pt"
)

inputs = {
    key: value.to(device)
    for key, value in inputs.items()
}

print("Running depth estimation...")

with torch.no_grad():
    outputs = model(**inputs)


# --------------------------------------------------
# Get predicted depth
# --------------------------------------------------
predicted_depth = outputs.predicted_depth

depth = predicted_depth.squeeze().cpu().numpy()


# --------------------------------------------------
# Print depth statistics
# --------------------------------------------------
print(f"Depth map shape: {depth.shape}")
print(f"Depth minimum: {depth.min():.6f}")
print(f"Depth maximum: {depth.max():.6f}")
print(f"Depth mean: {depth.mean():.6f}")


# --------------------------------------------------
# Save depth data
# --------------------------------------------------
depth_path = OUTPUT_DIR / "pothole_0_context_depth.npy"

np.save(depth_path, depth)

print("\nDepth data saved to:")
print(depth_path)

print("\nDEPTH ESTIMATION COMPLETE")