import torch
from transformers import AutoImageProcessor, AutoModelForDepthEstimation

MODEL_NAME = "depth-anything/Depth-Anything-V2-Small-hf"

print("Loading Depth Anything V2...")

device = "cuda" if torch.cuda.is_available() else "cpu"
print("Device:", device)

processor = AutoImageProcessor.from_pretrained(MODEL_NAME)

model = AutoModelForDepthEstimation.from_pretrained(MODEL_NAME)
model = model.to(device)
model.eval()

print("✅ Depth Anything V2 loaded successfully!")
print("Model:", MODEL_NAME)
print("Device:", device)

if torch.cuda.is_available():
    print("GPU:", torch.cuda.get_device_name(0))