from pathlib import Path

import numpy as np
import matplotlib.pyplot as plt


# ============================================================
# PATHS
# ============================================================

DEPTH_PATH = Path(
    "model2/depth/pothole_0_context_depth.npy"
)

REFERENCE_PATH = Path(
    "model2/reference_plane/context_reference_plane.npy"
)

CAVITY_MASK_PATH = Path(
    "model2/cavity/pothole_negative_cavity_mask.npy"
)

RESIDUAL_PATH = Path(
    "model2/reference_plane/context_residual.npy"
)

OUTPUT_DIR = Path(
    "model2/measurements"
)

OUTPUT_DIR.mkdir(
    parents=True,
    exist_ok=True
)


# ============================================================
# LOAD DATA
# ============================================================

print("=" * 60)
print("POTHOLE AREA + VOLUME CALCULATION")
print("=" * 60)


depth = np.load(
    DEPTH_PATH
)

reference_plane = np.load(
    REFERENCE_PATH
)

cavity_mask = np.load(
    CAVITY_MASK_PATH
)

residual = np.load(
    RESIDUAL_PATH
)


print(
    f"Depth shape       : {depth.shape}"
)

print(
    f"Reference shape   : {reference_plane.shape}"
)

print(
    f"Cavity mask shape : {cavity_mask.shape}"
)

print(
    f"Residual shape    : {residual.shape}"
)


# ============================================================
# VALIDATION
# ============================================================

if depth.shape != cavity_mask.shape:

    raise RuntimeError(
        "Depth map and cavity mask shapes do not match."
    )


if residual.shape != cavity_mask.shape:

    raise RuntimeError(
        "Residual map and cavity mask shapes do not match."
    )


# ============================================================
# VALID DEPTH
# ============================================================

valid_depth = (
    np.isfinite(depth)
    & (depth > 0)
)


# ============================================================
# VALID CAVITY PIXELS
# ============================================================

valid_cavity = (
    cavity_mask
    & valid_depth
    & np.isfinite(residual)
)


cavity_pixels = np.sum(
    valid_cavity
)


print("\nCavity information:")

print(
    f"Cavity pixels: {cavity_pixels}"
)


if cavity_pixels == 0:

    raise RuntimeError(
        "No valid cavity pixels found."
    )


# ============================================================
# STEP 1: CAVITY AREA
# ============================================================

# At this stage we do not have a real-world
# pixel-to-meter/cm calibration.
#
# Therefore area is reported in pixel^2.

area_pixel_squared = float(
    cavity_pixels
)


print("\nAREA:")

print(
    f"Cavity area: "
    f"{area_pixel_squared:.2f} pixel^2"
)


# ============================================================
# STEP 2: DEPTH DEVIATION
# ============================================================

# Negative residual represents the cavity
# according to our current pipeline.
#
# Convert it to positive magnitude.

cavity_depth_deviation = np.abs(
    residual[valid_cavity]
)


# Basic depth statistics

mean_depth_deviation = float(
    np.mean(
        cavity_depth_deviation
    )
)

max_depth_deviation = float(
    np.max(
        cavity_depth_deviation
    )
)

median_depth_deviation = float(
    np.median(
        cavity_depth_deviation
    )
)


print("\nDEPTH DEVIATION:")

print(
    f"Mean depth deviation   : "
    f"{mean_depth_deviation:.6f}"
)

print(
    f"Median depth deviation : "
    f"{median_depth_deviation:.6f}"
)

print(
    f"Maximum depth deviation: "
    f"{max_depth_deviation:.6f}"
)


# ============================================================
# STEP 3: RELATIVE VOLUME
# ============================================================

# Approximate volume by integrating depth
# deviation over the detected cavity area.
#
# Since each pixel currently represents one
# arbitrary image-area unit:
#
# Volume = sum(depth deviation)
#
# Units:
# pixel^2 × relative-depth-unit

relative_volume = float(
    np.sum(
        cavity_depth_deviation
    )
)


print("\nVOLUME:")

print(
    f"Relative cavity volume: "
    f"{relative_volume:.6f}"
)


# ============================================================
# STEP 4: AVERAGE DEPTH × AREA CHECK
# ============================================================

volume_check = (
    area_pixel_squared
    * mean_depth_deviation
)


print(
    "\nVolume cross-check:"
)

print(
    f"Area × mean depth: "
    f"{volume_check:.6f}"
)


# ============================================================
# STEP 5: CAVITY BOUNDING BOX
# ============================================================

ys, xs = np.where(
    valid_cavity
)


cavity_x1 = int(
    xs.min()
)

cavity_x2 = int(
    xs.max()
)

cavity_y1 = int(
    ys.min()
)

cavity_y2 = int(
    ys.max()
)


cavity_width = (
    cavity_x2
    - cavity_x1
    + 1
)

cavity_height = (
    cavity_y2
    - cavity_y1
    + 1
)


print("\nCAVITY BOUNDING BOX:")

print(
    f"Top-left     : "
    f"({cavity_x1}, {cavity_y1})"
)

print(
    f"Bottom-right : "
    f"({cavity_x2}, {cavity_y2})"
)

print(
    f"Width        : "
    f"{cavity_width} pixels"
)

print(
    f"Height       : "
    f"{cavity_height} pixels"
)


# ============================================================
# STEP 6: SAVE MEASUREMENTS
# ============================================================

OUTPUT_FILE = (
    OUTPUT_DIR
    / "pothole_area_volume.txt"
)


with open(
    OUTPUT_FILE,
    "w"
) as f:

    f.write(
        "POTHOLE AREA + VOLUME MEASUREMENTS\n"
    )

    f.write(
        "=================================\n\n"
    )

    f.write(
        f"Depth map shape: "
        f"{depth.shape}\n"
    )

    f.write(
        f"Cavity pixels: "
        f"{cavity_pixels}\n\n"
    )

    f.write(
        "AREA\n"
    )

    f.write(
        "----\n"
    )

    f.write(
        f"Cavity area: "
        f"{area_pixel_squared:.2f} pixel^2\n\n"
    )

    f.write(
        "DEPTH DEVIATION\n"
    )

    f.write(
        "---------------\n"
    )

    f.write(
        f"Mean depth deviation: "
        f"{mean_depth_deviation:.6f}\n"
    )

    f.write(
        f"Median depth deviation: "
        f"{median_depth_deviation:.6f}\n"
    )

    f.write(
        f"Maximum depth deviation: "
        f"{max_depth_deviation:.6f}\n\n"
    )

    f.write(
        "VOLUME\n"
    )

    f.write(
        "------\n"
    )

    f.write(
        f"Relative cavity volume: "
        f"{relative_volume:.6f}\n"
    )

    f.write(
        "Volume unit: "
        "pixel^2 × relative-depth-unit\n\n"
    )

    f.write(
        "CAVITY BOUNDING BOX\n"
    )

    f.write(
        "-------------------\n"
    )

    f.write(
        f"Top-left: "
        f"({cavity_x1}, {cavity_y1})\n"
    )

    f.write(
        f"Bottom-right: "
        f"({cavity_x2}, {cavity_y2})\n"
    )

    f.write(
        f"Width: "
        f"{cavity_width} pixels\n"
    )

    f.write(
        f"Height: "
        f"{cavity_height} pixels\n\n"
    )

    f.write(
        "NOTE\n"
    )

    f.write(
        "----\n"
    )

    f.write(
        "Depth Anything V2 currently provides "
        "relative depth.\n"
    )

    f.write(
        "Therefore area and volume are not yet "
        "in physical units such as cm^2 or cm^3.\n"
    )

    f.write(
        "Metric calibration will be added in "
        "the calibration stage.\n"
    )


# ============================================================
# VISUALIZATION
# ============================================================

plt.figure(
    figsize=(8, 6)
)

plt.imshow(
    valid_cavity,
    cmap="gray"
)

plt.title(
    "Detected Pothole Cavity"
)

plt.axis(
    "off"
)

plt.tight_layout()

MASK_IMAGE = (
    OUTPUT_DIR
    / "pothole_cavity_area.png"
)

plt.savefig(
    MASK_IMAGE,
    dpi=200
)

plt.show()


# ============================================================
# DEPTH MAP OF CAVITY
# ============================================================

cavity_depth_map = np.zeros_like(
    residual,
    dtype=float
)

cavity_depth_map[
    valid_cavity
] = cavity_depth_deviation


plt.figure(
    figsize=(8, 6)
)

plt.imshow(
    cavity_depth_map,
    cmap="viridis"
)

plt.colorbar(
    label="Relative Depth Deviation"
)

plt.title(
    "Pothole Cavity Depth"
)

plt.axis(
    "off"
)

plt.tight_layout()

DEPTH_IMAGE = (
    OUTPUT_DIR
    / "pothole_cavity_depth.png"
)

plt.savefig(
    DEPTH_IMAGE,
    dpi=200
)

plt.show()


# ============================================================
# FINAL OUTPUT
# ============================================================

print("\nFiles saved:")

print(
    OUTPUT_FILE
)

print(
    MASK_IMAGE
)

print(
    DEPTH_IMAGE
)


print(
    "\n"
    + "=" * 60
)

print(
    "AREA + VOLUME CALCULATION COMPLETE"
)

print(
    "=" * 60
)