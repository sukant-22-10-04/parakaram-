import cv2
import os
import argparse


def extract_frames(video_path, output_dir, target_fps):
    os.makedirs(output_dir, exist_ok=True)

    cap = cv2.VideoCapture(video_path)

    if not cap.isOpened():
        raise RuntimeError(f"Could not open video: {video_path}")

    original_fps = cap.get(cv2.CAP_PROP_FPS)
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

    if original_fps <= 0:
        raise RuntimeError("Could not determine video FPS.")

    duration = total_frames / original_fps

    print(f"Original FPS : {original_fps:.2f}")
    print(f"Total frames : {total_frames}")
    print(f"Duration     : {duration:.2f} seconds")
    print(f"Target FPS   : {target_fps}")

    frame_interval = max(1, int(round(original_fps / target_fps)))

    frame_number = 0
    saved_count = 0

    while True:
        ret, frame = cap.read()

        if not ret:
            break

        if frame_number % frame_interval == 0:
            filename = os.path.join(
                output_dir,
                f"frame_{saved_count:06d}.jpg"
            )

            cv2.imwrite(filename, frame)

            saved_count += 1

        frame_number += 1

    cap.release()

    print(f"\nExtraction complete.")
    print(f"Frames saved: {saved_count}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Extract frames from road video."
    )

    parser.add_argument(
        "--input",
        required=True,
        help="Path to input video"
    )

    parser.add_argument(
        "--output",
        default="dataset/raw_frames",
        help="Output directory"
    )

    parser.add_argument(
        "--fps",
        type=float,
        default=5,
        help="Frames to extract per second"
    )

    args = parser.parse_args()

    extract_frames(
        args.input,
        args.output,
        args.fps
    )