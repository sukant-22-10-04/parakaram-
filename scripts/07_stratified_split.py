from pathlib import Path
import xml.etree.ElementTree as ET
import random
import shutil
from collections import Counter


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
# SETTINGS
# ============================================================

TRAIN_RATIO = 0.70
VAL_RATIO = 0.20
TEST_RATIO = 0.10

SEED = 42


# ============================================================
# READ ALL MATCHED DATA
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
    set(image_files) & set(xml_files)
)


records = []


for stem in matched:

    xml_path = xml_files[stem]

    root = ET.parse(xml_path).getroot()

    width = int(root.findtext("size/width"))
    height = int(root.findtext("size/height"))

    objects = []

    for obj in root.findall("object"):

        rdd_class = obj.findtext("name")

        if rdd_class not in CLASS_MAP:
            continue

        bbox = obj.find("bndbox")

        xmin = float(bbox.findtext("xmin"))
        ymin = float(bbox.findtext("ymin"))
        xmax = float(bbox.findtext("xmax"))
        ymax = float(bbox.findtext("ymax"))

        x_center = ((xmin + xmax) / 2) / width
        y_center = ((ymin + ymax) / 2) / height

        box_width = (xmax - xmin) / width
        box_height = (ymax - ymin) / height

        if box_width <= 0 or box_height <= 0:
            continue

        class_id = CLASS_MAP[rdd_class]

        objects.append(
            (
                class_id,
                x_center,
                y_center,
                box_width,
                box_height,
            )
        )

    if objects:

        class_counts = Counter(
            obj[0] for obj in objects
        )

        records.append(
            {
                "stem": stem,
                "objects": objects,
                "class_counts": class_counts,
            }
        )


print("=" * 65)
print("STRATIFIED ROADSense DATASET SPLIT")
print("=" * 65)

print(f"\nUsable images: {len(records)}")


# ============================================================
# CREATE MANY RANDOM SPLITS
# AND SELECT THE BEST ONE
# ============================================================

random.seed(SEED)

best_split = None
best_score = float("inf")


total_images = len(records)

target_sizes = {
    "train": round(total_images * TRAIN_RATIO),
    "val": round(total_images * VAL_RATIO),
    "test": total_images
               - round(total_images * TRAIN_RATIO)
               - round(total_images * VAL_RATIO),
}


# Overall class object distribution

overall_counts = Counter()

for record in records:
    overall_counts.update(
        record["class_counts"]
    )


def calculate_score(splits):

    score = 0

    # --------------------------------------------------------
    # Penalize incorrect split sizes
    # --------------------------------------------------------

    for split_name in ["train", "val", "test"]:

        size_difference = abs(
            len(splits[split_name])
            - target_sizes[split_name]
        )

        score += size_difference * 100


    # --------------------------------------------------------
    # Class distribution
    # --------------------------------------------------------

    for class_id in range(4):

        total_class_objects = overall_counts[class_id]

        if total_class_objects == 0:
            continue

        for split_name in ["train", "val", "test"]:

            split_count = sum(
                r["class_counts"][class_id]
                for r in splits[split_name]
            )

            target_ratio = {
                "train": TRAIN_RATIO,
                "val": VAL_RATIO,
                "test": TEST_RATIO,
            }[split_name]

            expected = (
                total_class_objects
                * target_ratio
            )

            score += abs(
                split_count - expected
            )

            # Strong penalty if a class is absent
            if split_count == 0:
                score += 5000

    return score


# ============================================================
# RANDOM SEARCH
# ============================================================

for _ in range(10000):

    shuffled = records.copy()

    random.shuffle(shuffled)

    train_end = target_sizes["train"]

    val_end = (
        train_end +
        target_sizes["val"]
    )

    candidate = {
        "train": shuffled[:train_end],
        "val": shuffled[train_end:val_end],
        "test": shuffled[val_end:],
    }

    score = calculate_score(candidate)

    if score < best_score:

        best_score = score
        best_split = candidate


# ============================================================
# CLEAN OLD DATASET SPLITS
# ============================================================

for split in ["train", "val", "test"]:

    image_dir = OUTPUT_DIR / "images" / split
    label_dir = OUTPUT_DIR / "labels" / split

    image_dir.mkdir(
        parents=True,
        exist_ok=True
    )

    label_dir.mkdir(
        parents=True,
        exist_ok=True
    )

    for file in image_dir.iterdir():
        if file.is_file():
            file.unlink()

    for file in label_dir.iterdir():
        if file.is_file():
            file.unlink()


# ============================================================
# WRITE NEW DATASET
# ============================================================

for split_name, split_records in best_split.items():

    image_output = (
        OUTPUT_DIR /
        "images" /
        split_name
    )

    label_output = (
        OUTPUT_DIR /
        "labels" /
        split_name
    )

    for record in split_records:

        stem = record["stem"]

        source_image = image_files[stem]

        destination_image = (
            image_output /
            source_image.name
        )

        destination_label = (
            label_output /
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
            ) in record["objects"]:

                f.write(
                    f"{class_id} "
                    f"{x_center:.6f} "
                    f"{y_center:.6f} "
                    f"{box_width:.6f} "
                    f"{box_height:.6f}\n"
                )


# ============================================================
# PRINT FINAL STATISTICS
# ============================================================

print("\n" + "=" * 65)
print("NEW SPLIT")
print("=" * 65)

for split_name in ["train", "val", "test"]:

    split_records = best_split[split_name]

    counts = Counter()

    for record in split_records:
        counts.update(
            record["class_counts"]
        )

    print(f"\n{split_name.upper()}")
    print("-" * 40)

    print(
        f"Images: {len(split_records)}"
    )

    for class_id, class_name in enumerate(CLASS_NAMES):

        print(
            f"{class_name:<22}: "
            f"{counts[class_id]}"
        )


print("\n" + "=" * 65)
print("STRATIFIED SPLIT COMPLETE")
print("=" * 65)