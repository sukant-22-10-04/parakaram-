from pathlib import Path
import cv2


PROJECT_ROOT = Path(__file__).resolve().parent.parent

DATASET_DIR = PROJECT_ROOT / "roadsense_dataset"

SPLIT = "train"

IMAGE_DIR = DATASET_DIR / "images" / SPLIT
LABEL_DIR = DATASET_DIR / "labels" / SPLIT

OUTPUT_DIR = DATASET_DIR / "verification"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)


CLASS_NAMES = {
    0: "pothole",
    1: "alligator_crack",
    2: "longitudinal_crack",
    3: "transverse_crack",
}


# Take up to 20 images
image_files = sorted(IMAGE_DIR.glob("*"))[:20]

print("=" * 60)
print("YOLO ANNOTATION VERIFICATION")
print("=" * 60)

print(f"Checking {len(image_files)} images...\n")


for image_path in image_files:

    label_path = LABEL_DIR / f"{image_path.stem}.txt"

    image = cv2.imread(str(image_path))

    if image is None:
        print(f"Could not read: {image_path.name}")
        continue

    height, width = image.shape[:2]

    if not label_path.exists():
        print(f"No label: {image_path.name}")
        continue

    with open(label_path, "r") as f:

        for line in f:

            parts = line.strip().split()

            if len(parts) != 5:
                continue

            class_id = int(parts[0])

            x_center = float(parts[1])
            y_center = float(parts[2])
            box_width = float(parts[3])
            box_height = float(parts[4])

            # YOLO normalized → pixel coordinates

            x_center *= width
            y_center *= height
            box_width *= width
            box_height *= height

            xmin = int(x_center - box_width / 2)
            ymin = int(y_center - box_height / 2)

            xmax = int(x_center + box_width / 2)
            ymax = int(y_center + box_height / 2)

            # Keep inside image
            xmin = max(0, xmin)
            ymin = max(0, ymin)
            xmax = min(width - 1, xmax)
            ymax = min(height - 1, ymax)

            class_name = CLASS_NAMES.get(
                class_id,
                f"class_{class_id}"
            )

            cv2.rectangle(
                image,
                (xmin, ymin),
                (xmax, ymax),
                (0, 255, 0),
                2
            )

            cv2.putText(
                image,
                class_name,
                (xmin, max(ymin - 10, 20)),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.6,
                (0, 255, 0),
                2
            )

    output_path = OUTPUT_DIR / image_path.name

    cv2.imwrite(
        str(output_path),
        image
    )

    print(f"Verified: {image_path.name}")


print("\n" + "=" * 60)
print("VERIFICATION COMPLETE")
print("=" * 60)

print(f"\nOpen:")
print(OUTPUT_DIR)