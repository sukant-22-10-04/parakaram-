import cv2
import os


def extract_frames(video_path: str, output_folder: str = "frames", max_frames: int = 120):
    """
    Extract keyframes from a video using OpenCV with adaptive sampling.
    """
    os.makedirs(output_folder, exist_ok=True)
    cap = cv2.VideoCapture(video_path)

    if not cap.isOpened():
        return {
            "status": "error",
            "message": "Could not open video"
        }

    total_video_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 100)
    sample_interval = max(1, total_video_frames // max_frames)

    frame_count = 0
    saved_count = 0
    frame_paths = []

    while True:
        success, frame = cap.read()
        if not success:
            break

        frame_count += 1
        if frame_count % sample_interval == 0:
            frame_filename = os.path.join(
                output_folder,
                f"frame_{frame_count:06d}.jpg"
            )
            if cv2.imwrite(frame_filename, frame):
                frame_paths.append(frame_filename)
                saved_count += 1

    cap.release()

    return {
        "status": "success",
        "total_frames": frame_count,
        "saved_frames": saved_count,
        "output_folder": output_folder,
        "frame_paths": frame_paths
    }
def check_frame_quality(frame_path: str):
    """
    Check the quality of an extracted frame.
    """

    image = cv2.imread(frame_path)

    if image is None:
        return {
            "status": "error",
            "message": "Could not read frame"
        }

    height, width = image.shape[:2]

    resolution_ok = (
        width >= 640 and
        height >= 360
    )

    gray = cv2.cvtColor(
        image,
        cv2.COLOR_BGR2GRAY
    )

    blur_score = cv2.Laplacian(
        gray,
        cv2.CV_64F
    ).var()

    blur_ok = blur_score >= 100

    # -----------------------------
    # 3. Brightness check
    # -----------------------------

    brightness = gray.mean()

    brightness_ok = (
        40 <= brightness <= 220
    )

    # -----------------------------
    # Final quality decision
    # -----------------------------

    quality_checks = [
        resolution_ok,
        blur_ok,
        brightness_ok
    ]

    passed_checks = sum(quality_checks)

    quality_score = (
        passed_checks /
        len(quality_checks)
    )

    if quality_score >= 0.66:
        quality_status = "good"
    else:
        quality_status = "poor"

    return {
        "status": "success",
        "frame": frame_path,
        "width": width,
        "height": height,
        "blur_score": round(blur_score, 2),
        "brightness": round(float(brightness), 2),
        "quality_score": round(quality_score, 2),
        "quality_status": quality_status
    }
def enhance_frame(
    frame_path: str,
    output_folder: str = "enhanced_frames"
):
    """
    Enhance a poor-quality frame.
    """

    os.makedirs(output_folder, exist_ok=True)

    image = cv2.imread(frame_path)

    if image is None:
        return {
            "status": "error",
            "message": "Could not read frame"
        }

    # Convert to LAB color space
    lab = cv2.cvtColor(
        image,
        cv2.COLOR_BGR2LAB
    )

    # Split channels
    l_channel, a_channel, b_channel = cv2.split(lab)

    # Improve local contrast
    clahe = cv2.createCLAHE(
        clipLimit=2.0,
        tileGridSize=(8, 8)
    )

    enhanced_l = clahe.apply(l_channel)

    # Merge channels
    enhanced_lab = cv2.merge(
        [enhanced_l, a_channel, b_channel]
    )

    # Convert back to BGR
    enhanced = cv2.cvtColor(
        enhanced_lab,
        cv2.COLOR_LAB2BGR
    )

    # Slight sharpening
    blurred = cv2.GaussianBlur(
        enhanced,
        (0, 0),
        3
    )

    sharpened = cv2.addWeighted(
        enhanced,
        1.5,
        blurred,
        -0.5,
        0
    )

    # Create output filename
    filename = os.path.basename(frame_path)

    output_path = os.path.join(
        output_folder,
        f"enhanced_{filename}"
    )

    cv2.imwrite(
        output_path,
        sharpened
    )

    return {
        "status": "success",
        "original": frame_path,
        "enhanced": output_path
    }