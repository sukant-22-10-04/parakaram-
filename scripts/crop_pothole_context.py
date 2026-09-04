from pathlib import Path
from PIL import Image


# --------------------------------------------------
# Paths
# --------------------------------------------------
image_path = Path("roadsense_dataset/images/test/India_006847.jpg")
label_path = Path("roadsense_dataset/labels/test/India_006847.txt")

output_dir = Path("model2/crops")
output_dir.mkdir(parents=True, exist_ok=True)


# --------------------------------------------------
# Load image
# --------------------------------------------------
image = Image.open(image_path).convert("RGB")

img_width, img_height = image.size

print(f"Original image size: {img_width} x {img_height}")


# --------------------------------------------------
# Read YOLO annotation
# --------------------------------------------------
lines = label_path.read_text().strip().splitlines()

for i, line in enumerate(lines):

    parts = line.split()

    class_id = int(parts[0])

    # Only process pothole
    if class_id != 0:
        continue

    x_center = float(parts[1])
    y_center = float(parts[2])
    box_width = float(parts[3])
    box_height = float(parts[4])


    # --------------------------------------------------
    # Convert YOLO coordinates to pixels
    # --------------------------------------------------
    x_center_px = x_center * img_width
    y_center_px = y_center * img_height

    box_width_px = box_width * img_width
    box_height_px = box_height * img_height


    # Original bounding box
    x1 = x_center_px - box_width_px / 2
    y1 = y_center_px - box_height_px / 2
    x2 = x_center_px + box_width_px / 2
    y2 = y_center_px + box_height_px / 2


    # --------------------------------------------------
    # Add surrounding road context
    # --------------------------------------------------
    # 4x the pothole dimensions
    context_width = box_width_px * 4
    context_height = box_height_px * 4


    context_x1 = int(x_center_px - context_width / 2)
    context_y1 = int(y_center_px - context_height / 2)

    context_x2 = int(x_center_px + context_width / 2)
    context_y2 = int(y_center_px + context_height / 2)


    # Keep crop inside image
    context_x1 = max(0, context_x1)
    context_y1 = max(0, context_y1)

    context_x2 = min(img_width, context_x2)
    context_y2 = min(img_height, context_y2)


    # --------------------------------------------------
    # Create context crop
    # --------------------------------------------------
    crop = image.crop(
        (
            context_x1,
            context_y1,
            context_x2,
            context_y2
        )
    )


    # --------------------------------------------------
    # Save
    # --------------------------------------------------
    output_path = output_dir / f"pothole_{i}_context.jpg"

    crop.save(output_path)


    print()
    print("Pothole bounding box:")
    print(
        f"({int(x1)}, {int(y1)}) → "
        f"({int(x2)}, {int(y2)})"
    )

    print("Context crop:")
    print(
        f"({context_x1}, {context_y1}) → "
        f"({context_x2}, {context_y2})"
    )

    print(
        f"Context crop size: "
        f"{crop.width} x {crop.height}"
    )

    print(f"Saved to: {output_path}")