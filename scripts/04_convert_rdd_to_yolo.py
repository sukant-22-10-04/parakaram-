from pathlib import Path
import xml.etree.ElementTree as ET
import random
import shutil


# ============================================================
# PATHS
# ============================================================

PROJECT_ROOT = Path(__file__).resolve().parent.parent

IMAGE_DIR = PROJECT_ROOT / "archive" / "images"
XML_DIR = PROJECT_ROOT / "archive" / "xmls"

OUTPUT_DIR = PROJECT_ROOT / "roadsense_dataset"


# ============================================================
# ROADSense CLASSES
# ============================================================

CLASS_MAP = {
    "D11": 0,  # pothole
    "D10": 1,  # alligator crack
    "D00": 2,  # longitudinal crack
    "D01": 3,  # transverse crack
}


CLASS_NAMES = [
    "pothole",
    "alligator_crack",
    "longitudinal_crack",
    "transverse_crack",
]


# ============================================================
# DATA SPLIT
# ============================================================

TRAIN_RATIO = 0.70
VAL_RATIO = 0.20
TEST_RATIO = 0.10

RANDOM_SEED = 42


# ============================================================
# CREATE DIRECTORIES
# ============================================================

for split in ["train", "val", "test"]:

    (OUTPUT_DIR / "images" / split).mkdir(
        parents=True,
        exist_ok=True
    )

    (OUTPUT_DIR / "labels" / split).mkdir(
        parents=True,
        exist_ok=True
    )


# ============================================================
# FIND MATCHED IMAGE/XML PAIRS
# ============================================================

image_files = {
    p.stem: p
    for p in IMAGE_DIR.iterdir()
    if p.suffix.lower() in [".jpg", ".jpeg", ".png"]
}

xml_files = {
    p.stem: p
    for p in XML_DIR.glob("*.xml")
}


matched = sorted(
    set(image_files.keys()) &
    set(xml_files.keys())
)

print("=" * 60)
print("RDD2022 → YOLO CONVERSION")
print("=" * 60)

print(f"Images found : {len(image_files)}")
print(f"XML files    : {len(xml_files)}")
print(f"Matched      : {len(matched)}")


# ============================================================
# CHECK WHICH IMAGES CONTAIN OUR 4 CLASSES
# ============================================================

usable_images = []

class_object_counts = {
    class_name: 0
    for class_name in CLASS_NAMES
}


for stem in matched:

    xml_path = xml_files[stem]

    try:

        root = ET.parse(xml_path).getroot()

        width = int(root.findtext("size/width"))
        height = int(root.findtext("size/height"))

        valid_objects = []

        for obj in root.findall("object"):

            rdd_class = obj.findtext("name")

            if rdd_class not in CLASS_MAP:
                continue

            bbox = obj.find("bndbox")

            xmin = float(bbox.findtext("xmin"))
            ymin = float(bbox.findtext("ymin"))
            xmax = float(bbox.findtext("xmax"))
            ymax = float(bbox.findtext("ymax"))

            # -----------------------------------------------
            # Convert Pascal VOC → YOLO
            # -----------------------------------------------

            x_center = ((xmin + xmax) / 2) / width
            y_center = ((ymin + ymax) / 2) / height

            box_width = (xmax - xmin) / width
            box_height = (ymax - ymin) / height

            # -----------------------------------------------
            # Basic validation
            # -----------------------------------------------

            if box_width <= 0 or box_height <= 0:
                continue

            if not (
                0 <= x_center <= 1
                and 0 <= y_center <= 1
                and 0 < box_width <= 1
                and 0 < box_height <= 1
            ):
                continue

            class_id = CLASS_MAP[rdd_class]

            valid_objects.append(
                (
                    class_id,
                    x_center,
                    y_center,
                    box_width,
                    box_height,
                )
            )

            class_object_counts[
                CLASS_NAMES[class_id]
            ] += 1

        # Only keep images containing at least
        # one of our four target classes.

        if valid_objects:

            usable_images.append(
                (
                    stem,
                    valid_objects
                )
            )

    except Exception as e:

        print(f"ERROR: {xml_path.name}")
        print(e)


# ============================================================
# SHUFFLE + SPLIT
# ============================================================

random.seed(RANDOM_SEED)

random.shuffle(usable_images)

total = len(usable_images)

train_end = int(total * TRAIN_RATIO)

val_end = train_end + int(total * VAL_RATIO)

train_data = usable_images[:train_end]

val_data = usable_images[train_end:val_end]

test_data = usable_images[val_end:]


splits = {
    "train": train_data,
    "val": val_data,
    "test": test_data,
}


# ============================================================
# WRITE DATASET
# ============================================================

for split_name, data in splits.items():

    print(
        f"\nCreating {split_name}: "
        f"{len(data)} images"
    )

    for stem, objects in data:

        source_image = image_files[stem]

        destination_image = (
            OUTPUT_DIR /
            "images" /
            split_name /
            source_image.name
        )

        destination_label = (
            OUTPUT_DIR /
            "labels" /
            split_name /
            f"{stem}.txt"
        )

        shutil.copy2(
            source_image,
            destination_image
        )

        with open(
            destination_label,
            "w",
            encoding="utf-8"
        ) as f:

            for (
                class_id,
                x_center,
                y_center,
                box_width,
                box_height,
            ) in objects:

                f.write(
                    f"{class_id} "
                    f"{x_center:.6f} "
                    f"{y_center:.6f} "
                    f"{box_width:.6f} "
                    f"{box_height:.6f}\n"
                )


# ============================================================
# CREATE data.yaml
# ============================================================

yaml_content = f"""path: {OUTPUT_DIR.as_posix()}
train: images/train
val: images/val
test: images/test

names:
  0: pothole
  1: alligator_crack
  2: longitudinal_crack
  3: transverse_crack
"""

with open(
    OUTPUT_DIR / "data.yaml",
    "w",
    encoding="utf-8"
) as f:

    f.write(yaml_content)


# ============================================================
# FINAL REPORT
# ============================================================

print("\n" + "=" * 60)
print("CONVERSION COMPLETE")
print("=" * 60)

print(f"Usable images : {total}")

print(f"Train         : {len(train_data)}")
print(f"Validation    : {len(val_data)}")
print(f"Test          : {len(test_data)}")

print("\nObjects converted:")

for class_name, count in class_object_counts.items():

    print(
        f"{class_name:<20}: {count}"
    )

print("\nDataset created at:")

print(OUTPUT_DIR)

print("\n" + "=" * 60)