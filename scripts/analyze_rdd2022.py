from pathlib import Path
from collections import Counter
import xml.etree.ElementTree as ET


# ============================================================
# RDD2022 DATASET ANALYZER
# ============================================================

PROJECT_ROOT = Path(__file__).resolve().parent.parent

IMAGE_DIR = PROJECT_ROOT / "archive" / "images"
XML_DIR = PROJECT_ROOT / "archive" / "xmls"


def main():

    print("=" * 60)
    print("        RDD2022 DATASET ANALYSIS")
    print("=" * 60)

    # --------------------------------------------------------
    # Find files
    # --------------------------------------------------------

    image_files = list(IMAGE_DIR.glob("*"))
    xml_files = list(XML_DIR.glob("*.xml"))

    image_names = {
        file.stem.lower(): file
        for file in image_files
        if file.suffix.lower() in [".jpg", ".jpeg", ".png"]
    }

    xml_names = {
        file.stem.lower(): file
        for file in xml_files
    }

    print(f"\nImages found : {len(image_names)}")
    print(f"XML files    : {len(xml_names)}")

    # --------------------------------------------------------
    # Check image/XML matching
    # --------------------------------------------------------

    matched = set(image_names.keys()) & set(xml_names.keys())
    missing_xml = set(image_names.keys()) - set(xml_names.keys())
    missing_image = set(xml_names.keys()) - set(image_names.keys())

    print(f"\nMatched pairs       : {len(matched)}")
    print(f"Images without XML  : {len(missing_xml)}")
    print(f"XML without image   : {len(missing_image)}")

    # --------------------------------------------------------
    # Read XML classes
    # --------------------------------------------------------

    class_counter = Counter()
    image_class_counter = Counter()
    object_count = 0
    multiple_object_images = 0

    examples = {}

    for stem in sorted(matched):

        xml_path = xml_names[stem]

        try:
            root = ET.parse(xml_path).getroot()

            objects = root.findall("object")

            if len(objects) > 1:
                multiple_object_images += 1

            classes_in_image = set()

            for obj in objects:

                name_element = obj.find("name")

                if name_element is None:
                    continue

                class_name = name_element.text.strip()

                class_counter[class_name] += 1
                classes_in_image.add(class_name)

                if class_name not in examples:
                    examples[class_name] = xml_path.name

                object_count += 1

            for class_name in classes_in_image:
                image_class_counter[class_name] += 1

        except Exception as e:

            print(f"ERROR reading: {xml_path.name}")
            print(e)

    # --------------------------------------------------------
    # Results
    # --------------------------------------------------------

    print("\n" + "=" * 60)
    print("CLASS DISTRIBUTION")
    print("=" * 60)

    for class_name, count in sorted(class_counter.items()):
        print(f"{class_name:<10} : {count:>6} objects")

    print("\n" + "=" * 60)
    print("IMAGES CONTAINING EACH CLASS")
    print("=" * 60)

    for class_name, count in sorted(image_class_counter.items()):
        print(f"{class_name:<10} : {count:>6} images")

    print("\n" + "=" * 60)
    print("OTHER INFORMATION")
    print("=" * 60)

    print(f"Total annotated objects       : {object_count}")
    print(f"Images with multiple objects  : {multiple_object_images}")

    print("\n" + "=" * 60)
    print("EXAMPLE XML FILE FOR EACH CLASS")
    print("=" * 60)

    for class_name, filename in sorted(examples.items()):
        print(f"{class_name:<10} : {filename}")

    print("\n" + "=" * 60)
    print("ANALYSIS COMPLETE")
    print("=" * 60)


if __name__ == "__main__":
    main()