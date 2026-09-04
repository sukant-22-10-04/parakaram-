from pathlib import Path

import numpy as np
import matplotlib.pyplot as plt
from scipy import ndimage


# ============================================================
# PATHS
# ============================================================

DEPTH_PATH = Path(
    "model2/depth/pothole_0_context_depth.npy"
)

REFERENCE_PATH = Path(
    "model2/reference_plane/context_reference_plane.npy"
)

OUTPUT_DIR = Path("model2/cavity")
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)


# ============================================================
# CONTEXT CROP
# ============================================================

CONTEXT_X1 = 376
CONTEXT_Y1 = 367

CONTEXT_WIDTH = 164
CONTEXT_HEIGHT = 212


# ============================================================
# YOLO POTHOLE BOX
# ============================================================

POTHOLE_X1 = 438
POTHOLE_Y1 = 447

POTHOLE_X2 = 479
POTHOLE_Y2 = 500


# ============================================================
# LOAD DATA
# ============================================================

depth = np.load(DEPTH_PATH)

reference_plane = np.load(
    REFERENCE_PATH
)

residual = depth - reference_plane

height, width = depth.shape


print("=" * 60)
print("POTHOLE-SPECIFIC CAVITY ANALYSIS - FIXED")
print("=" * 60)

print(
    f"Depth shape     : {depth.shape}"
)

print(
    f"Reference shape : {reference_plane.shape}"
)


# ============================================================
# VALID DEPTH
# ============================================================

valid_depth = (
    np.isfinite(depth)
    & (depth > 0)
)


# ============================================================
# CONVERT YOLO BOX TO CONTEXT COORDINATES
# ============================================================

local_x1 = POTHOLE_X1 - CONTEXT_X1
local_y1 = POTHOLE_Y1 - CONTEXT_Y1

local_x2 = POTHOLE_X2 - CONTEXT_X1
local_y2 = POTHOLE_Y2 - CONTEXT_Y1


print("\nPothole in context crop:")

print(
    f"({local_x1},{local_y1}) "
    f"-> "
    f"({local_x2},{local_y2})"
)


# ============================================================
# MAP TO DEPTH-MAP COORDINATES
# ============================================================

scale_x = width / CONTEXT_WIDTH
scale_y = height / CONTEXT_HEIGHT


depth_x1 = int(local_x1 * scale_x)
depth_y1 = int(local_y1 * scale_y)

depth_x2 = int(local_x2 * scale_x)
depth_y2 = int(local_y2 * scale_y)


print("\nPothole in depth-map coordinates:")

print(
    f"({depth_x1},{depth_y1}) "
    f"-> "
    f"({depth_x2},{depth_y2})"
)


# ============================================================
# SMALL PADDING
# ============================================================

pothole_width = depth_x2 - depth_x1
pothole_height = depth_y2 - depth_y1


# IMPORTANT:
# Use only 40% padding instead of 150%.

padding_x = int(
    pothole_width * 0.40
)

padding_y = int(
    pothole_height * 0.40
)


roi_x1 = max(
    0,
    depth_x1 - padding_x
)

roi_y1 = max(
    0,
    depth_y1 - padding_y
)

roi_x2 = min(
    width,
    depth_x2 + padding_x
)

roi_y2 = min(
    height,
    depth_y2 + padding_y
)


print("\nAnalysis ROI:")

print(
    f"({roi_x1},{roi_y1}) "
    f"-> "
    f"({roi_x2},{roi_y2})"
)


# ============================================================
# EXTRACT ROI
# ============================================================

roi_residual = residual[
    roi_y1:roi_y2,
    roi_x1:roi_x2
]

roi_valid = valid_depth[
    roi_y1:roi_y2,
    roi_x1:roi_x2
]


print(
    f"ROI shape: "
    f"{roi_residual.shape}"
)


# ============================================================
# REMOVE INVALID VALUES
# ============================================================

valid_values = roi_residual[
    roi_valid
]

valid_values = valid_values[
    np.isfinite(valid_values)
]


if len(valid_values) == 0:

    raise RuntimeError(
        "No valid depth values found inside ROI."
    )


print(
    f"Valid ROI pixels: "
    f"{len(valid_values)}"
)


# ============================================================
# CAVITY THRESHOLD
# ============================================================

negative_threshold = np.percentile(
    valid_values,
    20
)

positive_threshold = np.percentile(
    valid_values,
    80
)


print("\nROI thresholds:")

print(
    f"Negative threshold "
    f"(20th percentile): "
    f"{negative_threshold:.6f}"
)

print(
    f"Positive threshold "
    f"(80th percentile): "
    f"{positive_threshold:.6f}"
)


# ============================================================
# CREATE MASKS
# ============================================================

negative_mask_roi = (
    roi_residual <= negative_threshold
) & roi_valid


positive_mask_roi = (
    roi_residual >= positive_threshold
) & roi_valid


# ============================================================
# REMOVE SMALL COMPONENTS
# ============================================================

def remove_small_components(
    mask,
    min_pixels=50
):

    labeled, number = ndimage.label(
        mask
    )

    cleaned = np.zeros_like(
        mask,
        dtype=bool
    )

    for component_id in range(
        1,
        number + 1
    ):

        component = (
            labeled == component_id
        )

        if component.sum() >= min_pixels:

            cleaned |= component

    return cleaned


negative_mask_roi = (
    remove_small_components(
        negative_mask_roi,
        min_pixels=50
    )
)


positive_mask_roi = (
    remove_small_components(
        positive_mask_roi,
        min_pixels=50
    )
)


# ============================================================
# FULL-SIZE MASK
# ============================================================

negative_mask = np.zeros(
    (height, width),
    dtype=bool
)

positive_mask = np.zeros(
    (height, width),
    dtype=bool
)


negative_mask[
    roi_y1:roi_y2,
    roi_x1:roi_x2
] = negative_mask_roi


positive_mask[
    roi_y1:roi_y2,
    roi_x1:roi_x2
] = positive_mask_roi


# ============================================================
# STATISTICS
# ============================================================

negative_pixels = np.abs(
    roi_residual[
        negative_mask_roi
    ]
)


positive_pixels = np.abs(
    roi_residual[
        positive_mask_roi
    ]
)


print("\nCavity candidate statistics:")

print(
    f"Negative cavity pixels: "
    f"{negative_mask.sum()}"
)

print(
    f"Positive candidate pixels: "
    f"{positive_mask.sum()}"
)


if len(negative_pixels) > 0:

    print(
        f"Negative cavity mean deviation: "
        f"{negative_pixels.mean():.6f}"
    )

    print(
        f"Negative cavity maximum deviation: "
        f"{negative_pixels.max():.6f}"
    )

else:

    print(
        "No negative cavity detected."
    )


# ============================================================
# SAVE MASKS
# ============================================================

np.save(
    OUTPUT_DIR /
    "pothole_negative_cavity_mask.npy",
    negative_mask
)

np.save(
    OUTPUT_DIR /
    "pothole_positive_candidate_mask.npy",
    positive_mask
)


# ============================================================
# VISUALIZATION
# ============================================================

plt.figure(figsize=(8, 6))

plt.imshow(
    negative_mask,
    cmap="gray"
)

plt.title(
    "Pothole Negative Residual Cavity Mask"
)

plt.axis("off")

plt.tight_layout()

plt.savefig(
    OUTPUT_DIR /
    "pothole_negative_cavity_mask.png",
    dpi=200
)

plt.show()


plt.figure(figsize=(8, 6))

plt.imshow(
    positive_mask,
    cmap="gray"
)

plt.title(
    "Positive Residual Candidate Mask"
)

plt.axis("off")

plt.tight_layout()

plt.savefig(
    OUTPUT_DIR /
    "pothole_positive_candidate_mask.png",
    dpi=200
)

plt.show()


# ============================================================
# SAVE MEASUREMENTS
# ============================================================

with open(
    OUTPUT_DIR /
    "pothole_cavity_measurements.txt",
    "w"
) as f:

    f.write(
        "POTHOLE CAVITY ANALYSIS\n"
    )

    f.write(
        "=======================\n\n"
    )

    f.write(
        f"Depth map: {depth.shape}\n"
    )

    f.write(
        f"Pothole depth box: "
        f"({depth_x1},{depth_y1}) -> "
        f"({depth_x2},{depth_y2})\n"
    )

    f.write(
        f"Analysis ROI: "
        f"({roi_x1},{roi_y1}) -> "
        f"({roi_x2},{roi_y2})\n\n"
    )

    f.write(
        f"Negative threshold: "
        f"{negative_threshold:.6f}\n"
    )

    f.write(
        f"Negative cavity pixels: "
        f"{negative_mask.sum()}\n"
    )

    if len(negative_pixels) > 0:

        f.write(
            f"Mean deviation: "
            f"{negative_pixels.mean():.6f}\n"
        )

        f.write(
            f"Maximum deviation: "
            f"{negative_pixels.max():.6f}\n"
        )


print("\nFiles saved.")

print(
    "\nPOTHOLE-SPECIFIC CAVITY ANALYSIS COMPLETE"
)