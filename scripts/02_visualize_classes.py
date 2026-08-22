from pathlib import Path
import xml.etree.ElementTree as ET
import cv2


PROJECT_ROOT = Path(__file__).resolve().parent.parent

IMAGE_DIR = PROJECT_ROOT / "archive" / "images"
XML_DIR = PROJECT_ROOT / "archive" / "xmls"

OUTPUT_DIR = PROJECT_ROOT / "class_samples"

CLASSES = [
    "D00",
    "D01",
    "D10",
    "D11",
    "D20",
    "D40",
    "D43",
    "D44",
    "D50",
]

SAMPLES_PER_CLASS = 5


def main():

    OUTPUT_DIR.mkdir(exist_ok=True)

    for class_name in CLASSES:

        class_output = OUTPUT_DIR / class_name
        class_output.mkdir(exist_ok=True)

        saved = 0

        for xml_path in sorted(XML_DIR.glob("*.xml")):

            if saved >= SAMPLES_PER_CLASS:
                break

            try:
                root = ET.parse(xml_path).getroot()

                image_filename = root.findtext("filename")

                image_path = IMAGE_DIR / image_filename

                if not image_path.exists():
                    continue

                image = cv2.imread(str(image_path))

                if image is None:
                    continue

                found_class = False

                for obj in root.findall("object"):

                    name = obj.findtext("name")

                    if name != class_name:
                        continue

                    found_class = True

                    box = obj.find("bndbox")

                    xmin = int(box.findtext("xmin"))
                    ymin = int(box.findtext("ymin"))
                    xmax = int(box.findtext("xmax"))
                    ymax = int(box.findtext("ymax"))

                    cv2.rectangle(
                        image,
                        (xmin, ymin),
                        (xmax, ymax),
                        (0, 255, 0),
                        3
                    )

                    cv2.putText(
                        image,
                        class_name,
                        (xmin, max(ymin - 10, 30)),
                        cv2.FONT_HERSHEY_SIMPLEX,
                        0.9,
                        (0, 255, 0),
                        2
                    )

                if found_class:

                    output_path = (
                        class_output /
                        f"{saved + 1}_{image_filename}"
                    )

                    cv2.imwrite(
                        str(output_path),
                        image
                    )

                    saved += 1

            except Exception as e:

                print(f"Error reading {xml_path.name}: {e}")

        print(f"{class_name}: saved {saved} samples")

    print("\nDone!")
    print(f"Open this folder:")
    print(OUTPUT_DIR)


if __name__ == "__main__":
    main()