from pathlib import Path
from ultralytics import YOLO

PROJECT_ROOT = Path(__file__).resolve().parent.parent
model = YOLO(str(PROJECT_ROOT / "models" / "best.pt"))

img_dir = PROJECT_ROOT / "roadsense_dataset" / "images" / "test"
imgs = sorted(img_dir.glob("*.jpg"))
print("total images:", len(imgs), flush=True)

found = []
for idx, p in enumerate(imgs):
    results = model.predict(source=str(p), conf=0.25, device="cuda", verbose=False)
    r = results[0]
    if r.boxes is not None:
        for b in r.boxes:
            cid = int(b.cls[0].item())
            conf = float(b.conf[0].item())
            if cid == 0:
                found.append((p.name, conf))
                print(p.name, conf, flush=True)
    print(f"[{idx+1}/{len(imgs)}] processed {p.name}", flush=True)

print("\nTOTAL POTHOLE DETECTIONS:", len(found), flush=True)
for name, conf in found:
    print(name, conf)
