from pathlib import Path
from PIL import Image

# Paths
image_path = Path("roadsense_dataset/images/test/India_006847.jpg")
label_path = Path("roadsense_dataset/labels/test/India_006847.txt")

# Output folder
output_dir = Path("model2/crops")
output_dir.mkdir(parents=True, exist_ok=True)

# Load image
image = Image.open(image_path)
img_width, img_height = image.size

# Read YOLO annotation
lines = label_path.read_text().strip().splitlines()

for i, line in enumerate(lines):
    parts = line.split()

    class_id = int(parts[0])
    x_center = float(parts[1])
    y_center = float(parts[2])
    box_width = float(parts[3])
    box_height = float(parts[4])

    # We only want pothole (class 0)
    if class_id != 0:
        continue

    # Convert normalized YOLO coordinates to pixels
    x_center_px = x_center * img_width
    y_center_px = y_center * img_height
    box_width_px = box_width * img_width
    box_height_px = box_height * img_height

    # Calculate bounding box
    x1 = int(x_center_px - box_width_px / 2)
    y1 = int(y_center_px - box_height_px / 2)
    x2 = int(x_center_px + box_width_px / 2)
    y2 = int(y_center_px + box_height_px / 2)

    # Keep coordinates inside image
    x1 = max(0, x1)
    y1 = max(0, y1)
    x2 = min(img_width, x2)
    y2 = min(img_height, y2)

    # Crop
    crop = image.crop((x1, y1, x2, y2))

    # Save
    output_path = output_dir / f"pothole_{i}.jpg"
    crop.save(output_path)

    print(f"Image size : {img_width} x {img_height}")
    print(f"Bounding box: ({x1}, {y1}) → ({x2}, {y2})")
    print(f"Crop size  : {crop.width} x {crop.height}")
    print(f"Saved to   : {output_path}")