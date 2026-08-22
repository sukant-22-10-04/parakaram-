from pathlib import Path
import xml.etree.ElementTree as ET
from collections import Counter

PROJECT_ROOT = Path(__file__).resolve().parent.parent

XML_DIR = PROJECT_ROOT / "archive" / "xmls"

TARGET_CLASS = "D40"

object_counter = Counter()
images_with_d40 = 0

for xml_path in XML_DIR.glob("*.xml"):

    root = ET.parse(xml_path).getroot()

    has_d40 = False

    for obj in root.findall("object"):

        name = obj.findtext("name")

        if name == TARGET_CLASS:
            has_d40 = True

            # Count other classes appearing in the same image
            for other in root.findall("object"):
                other_name = other.findtext("name")
                object_counter[other_name] += 1

    if has_d40:
        images_with_d40 += 1

print("=" * 60)
print("D40 ANALYSIS")
print("=" * 60)

print(f"\nImages containing D40: {images_with_d40}")

print("\nClasses appearing in D40 images:")
for name, count in object_counter.most_common():
    print(f"{name:<10} : {count}")

print("\nDone.")