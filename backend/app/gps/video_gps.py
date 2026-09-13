import cv2
from datetime import timedelta
from pathlib import Path
from .gps_reader import load_gps_data, find_nearest_location


def match_video_frames_to_gps(video_path: str, gps_records: list = None) -> list:
    """
    Matches extracted video frames with synchronized GPS timestamps.
    """
    if gps_records is None:
        gps_records = load_gps_data()

    if not gps_records:
        return []

    video = cv2.VideoCapture(video_path)
    if not video.isOpened():
        return []

    video_start_time = gps_records[0]["timestamp"]
    fps = video.get(cv2.CAP_PROP_FPS) or 30.0

    frame_matches = []
    frame_number = 0

    while True:
        success, frame = video.read()
        if not success:
            break

        elapsed_seconds = frame_number / fps
        frame_timestamp = video_start_time + timedelta(seconds=elapsed_seconds)
        location = find_nearest_location(frame_timestamp, gps_records)

        frame_matches.append({
            "frame_number": frame_number,
            "timestamp": frame_timestamp,
            "latitude": location["latitude"],
            "longitude": location["longitude"]
        })
        frame_number += 1

    video.release()
    return frame_matches