from pathlib import Path
from collections import Counter

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DATASET_DIR = PROJECT_ROOT / "roadsense_dataset"

CLASS_NAMES = {
    0: "pothole",
    1: "alligator_crack",
    2: "longitudinal_crack",
    3: "transverse_crack",
}

print("=" * 65)
print("ROADSense YOLO DATASET STATISTICS")
print("=" * 65)

total_images = 0
total_objects = 0

for split in ["train", "val", "test"]:

    image_dir = DATASET_DIR / "images" / split
    label_dir = DATASET_DIR / "labels" / split

    images = list(image_dir.glob("*"))
    labels = list(label_dir.glob("*.txt"))

    counter = Counter()

    for label_file in labels:

        with open(label_file, "r", encoding="utf-8") as f:

            for line in f:

                parts = line.strip().split()

                if len(parts) != 5:
                    continue

                class_id = int(parts[0])

                counter[class_id] += 1
                total_objects += 1

    total_images += len(images)

    print(f"\n{split.upper()}")
    print("-" * 40)

    print(f"Images: {len(images)}")
    print(f"Labels: {len(labels)}")

    for class_id, class_name in CLASS_NAMES.items():

        print(
            f"{class_name:<22}: "
            f"{counter[class_id]}"
        )

print("\n" + "=" * 65)
print("TOTAL")
print("=" * 65)

print(f"Images : {total_images}")
print(f"Objects: {total_objects}")

print("\nDone.")