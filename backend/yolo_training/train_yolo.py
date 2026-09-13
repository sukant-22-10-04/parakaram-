from ultralytics import YOLO
from pathlib import Path


def main():
    PROJECT_ROOT = Path(__file__).resolve().parent
    DATASET_YAML = PROJECT_ROOT / "roadsense_dataset" / "data.yaml"

    print("=" * 60)
    print("RoadSense YOLO11m TRAINING")
    print("=" * 60)

    print(f"Dataset : {DATASET_YAML}")
    print("Device  : CPU")
    print("Classes : 4")
    print("=" * 60)

    model = YOLO("yolo11m.pt")

    results = model.train(
        data=str(DATASET_YAML),

        epochs=10,
        imgsz=960,

        batch=4,

        device="cpu",
        workers=2,

        optimizer="AdamW",
        lr0=0.001,
        lrf=0.01,
        momentum=0.937,
        weight_decay=0.0005,
        warmup_epochs=3.0,

        box=7.5,
        cls=0.5,
        dfl=1.5,

        patience=30,

        hsv_h=0.015,
        hsv_s=0.7,
        hsv_v=0.4,

        degrees=5.0,
        translate=0.1,
        scale=0.5,
        shear=0.0,
        perspective=0.0002,

        flipud=0.0,
        fliplr=0.5,

        mosaic=1.0,
        mixup=0.1,
        copy_paste=0.1,

        project=str(PROJECT_ROOT / "runs"),
        name="roadsense_yolo11m",
        pretrained=True,
        save=True,
        plots=True,
    )

    print("\n" + "=" * 60)
    print("TRAINING COMPLETE")
    print("=" * 60)

    print(
        "Best model:",
        PROJECT_ROOT /
        "runs" /
        "roadsense_yolo11m" /
        "weights" /
        "best.pt"
    )

if __name__ == "__main__":
    main()