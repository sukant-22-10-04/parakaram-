from pathlib import Path
import cv2
import numpy as np
import math

INPUT_DIR = Path("dataset/quality/good")
OUTPUT = Path("dataset/quality/good_preview.jpg")

# Get image files
files = sorted(
    list(INPUT_DIR.glob("*.jpg")) +
    list(INPUT_DIR.glob("*.jpeg")) +
    list(INPUT_DIR.glob("*.png"))
)

if not files:
    print(f"No images found in: {INPUT_DIR}")
    raise SystemExit(1)

# Show first 100 frames
files = files[:100]

# Thumbnail dimensions
thumb_w = 240
thumb_h = 135

cols = 5
rows = math.ceil(len(files) / cols)

# Create blank contact sheet
sheet = np.full(
    (rows * thumb_h, cols * thumb_w, 3),
    255,
    dtype=np.uint8
)

valid = 0

for i, file in enumerate(files):
    img = cv2.imread(str(file))

    if img is None:
        print(f"Could not read: {file}")
        continue

    img = cv2.resize(img, (thumb_w, thumb_h))

    x = (i % cols) * thumb_w
    y = (i // cols) * thumb_h

    sheet[y:y + thumb_h, x:x + thumb_w] = img

    valid += 1

# Make sure the output directory exists
OUTPUT.parent.mkdir(parents=True, exist_ok=True)

success = cv2.imwrite(str(OUTPUT), sheet)

if not success:
    print("ERROR: Could not save contact sheet.")
    raise SystemExit(1)

print(f"Contact sheet created successfully!")
print(f"Frames displayed: {valid}")
print(f"Saved to: {OUTPUT}")