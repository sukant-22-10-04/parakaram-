import cv2
import os
import csv
import shutil
import argparse


def calculate_blur_score(frame):
    """
    Calculate blur using the variance of the Laplacian.
    Higher score = sharper image.
    Lower score = more blurry image.
    """
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)

    blur_score = cv2.Laplacian(
        gray,
        cv2.CV_64F
    ).var()

    return blur_score


def calculate_brightness(frame):
    """
    Calculate average brightness of the frame.
    Range is approximately 0-255.
    """
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)

    brightness = gray.mean()

    return brightness


def classify_frame(
    blur_score,
    brightness,
    blur_threshold=80,
    dark_threshold=30,
    bright_threshold=230
):
    """
    Decide whether a frame is good or should be flagged.
    """

    reasons = []

    if blur_score < blur_threshold:
        reasons.append("blurry")

    if brightness < dark_threshold:
        reasons.append("too_dark")

    if brightness > bright_threshold:
        reasons.append("overexposed")

    if len(reasons) == 0:
        status = "GOOD"
    else:
        status = "FLAGGED"

    return status, reasons


def process_frames(
    input_dir,
    good_dir,
    flagged_dir,
    csv_path
):
    os.makedirs(good_dir, exist_ok=True)
    os.makedirs(flagged_dir, exist_ok=True)

    image_extensions = (
        ".jpg",
        ".jpeg",
        ".png",
        ".bmp"
    )

    frame_files = [
        file for file in os.listdir(input_dir)
        if file.lower().endswith(image_extensions)
    ]

    frame_files.sort()

    if not frame_files:
        print("No images found.")
        return

    results = []

    print(f"Found {len(frame_files)} frames.")
    print("Checking frame quality...\n")

    for index, filename in enumerate(frame_files):

        image_path = os.path.join(
            input_dir,
            filename
        )

        frame = cv2.imread(image_path)

        if frame is None:
            print(f"Could not read: {filename}")
            continue

        blur_score = calculate_blur_score(frame)

        brightness = calculate_brightness(frame)

        status, reasons = classify_frame(
            blur_score,
            brightness
        )

        reason_text = ",".join(reasons)

        results.append([
            filename,
            round(blur_score, 2),
            round(brightness, 2),
            status,
            reason_text
        ])

        if status == "GOOD":

            destination = os.path.join(
                good_dir,
                filename
            )

            shutil.copy2(
                image_path,
                destination
            )

        else:

            destination = os.path.join(
                flagged_dir,
                filename
            )

            shutil.copy2(
                image_path,
                destination
            )

        print(
            f"{filename:25} "
            f"Blur: {blur_score:8.2f} | "
            f"Brightness: {brightness:6.2f} | "
            f"{status}"
        )

    with open(
        csv_path,
        "w",
        newline="",
        encoding="utf-8"
    ) as file:

        writer = csv.writer(file)

        writer.writerow([
            "filename",
            "blur_score",
            "brightness",
            "status",
            "reason"
        ])

        writer.writerows(results)

    good_count = sum(
        1 for result in results
        if result[3] == "GOOD"
    )

    flagged_count = sum(
        1 for result in results
        if result[3] == "FLAGGED"
    )

    print("\n--------------------------------")
    print("QUALITY CHECK COMPLETE")
    print("--------------------------------")

    print(f"Total frames   : {len(results)}")
    print(f"Good frames    : {good_count}")
    print(f"Flagged frames : {flagged_count}")

    print(f"\nMetadata saved to:")
    print(csv_path)


if __name__ == "__main__":

    parser = argparse.ArgumentParser(
        description="Check quality of extracted road frames."
    )

    parser.add_argument(
        "--input",
        default="dataset/raw_frames",
        help="Directory containing extracted frames"
    )

    parser.add_argument(
        "--good",
        default="dataset/quality/good",
        help="Directory for good frames"
    )

    parser.add_argument(
        "--flagged",
        default="dataset/quality/flagged",
        help="Directory for flagged frames"
    )

    parser.add_argument(
        "--csv",
        default="dataset/quality/frame_quality.csv",
        help="CSV file containing quality information"
    )

    args = parser.parse_args()

    process_frames(
        args.input,
        args.good,
        args.flagged,
        args.csv
    )