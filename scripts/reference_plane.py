from pathlib import Path

import numpy as np
import matplotlib.pyplot as plt


# ============================================================
# PATHS
# ============================================================

DEPTH_PATH = Path(
    "model2/depth/pothole_0_context_depth.npy"
)

OUTPUT_DIR = Path("model2/reference_plane")
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)


# ============================================================
# LOAD DEPTH
# ============================================================

depth = np.load(DEPTH_PATH)

height, width = depth.shape

print("=" * 60)
print("REFERENCE PLANE CALCULATION - FIXED")
print("=" * 60)

print(f"Depth map shape : {depth.shape}")
print(f"Depth min       : {depth.min():.6f}")
print(f"Depth max       : {depth.max():.6f}")
print(f"Depth mean      : {depth.mean():.6f}")


# ============================================================
# COORDINATE GRID
# ============================================================

y, x = np.mgrid[0:height, 0:width]


# ============================================================
# BORDER REGION
# ============================================================

border_width = 50

border_mask = (
    (x < border_width)
    | (x >= width - border_width)
    | (y < border_width)
    | (y >= height - border_width)
)


# ============================================================
# VALID DEPTH MASK
# ============================================================

# Depth values of 0 are treated as invalid.

valid_depth = (
    np.isfinite(depth)
    & (depth > 0)
)


# Only use valid border pixels.

final_mask = (
    border_mask
    & valid_depth
)


x_border = x[final_mask]
y_border = y[final_mask]
z_border = depth[final_mask]


print(
    f"\nValid border pixels used: "
    f"{len(z_border)}"
)


# ============================================================
# CHECK
# ============================================================

if len(z_border) < 100:

    raise RuntimeError(
        "Not enough valid border pixels to fit "
        "the reference plane."
    )


# ============================================================
# FIT PLANE
#
# Z = aX + bY + c
# ============================================================

A = np.column_stack(
    [
        x_border,
        y_border,
        np.ones_like(x_border)
    ]
)


coefficients, _, _, _ = np.linalg.lstsq(
    A,
    z_border,
    rcond=None
)


a, b, c = coefficients


print("\nReference plane:")

print(
    f"Z = {a:.8f}X "
    f"+ {b:.8f}Y "
    f"+ {c:.8f}"
)


# ============================================================
# CREATE REFERENCE PLANE
# ============================================================

reference_plane = (
    a * x
    + b * y
    + c
)


# ============================================================
# RESIDUAL
# ============================================================

residual = depth - reference_plane


# Invalid depth locations are ignored.

residual[~valid_depth] = np.nan


valid_residual = residual[
    np.isfinite(residual)
]


print("\nResidual statistics:")

print(
    f"Minimum residual : "
    f"{valid_residual.min():.6f}"
)

print(
    f"Maximum residual : "
    f"{valid_residual.max():.6f}"
)

print(
    f"Mean residual    : "
    f"{valid_residual.mean():.6f}"
)


# ============================================================
# SAVE
# ============================================================

np.save(
    OUTPUT_DIR / "context_reference_plane.npy",
    reference_plane
)

np.save(
    OUTPUT_DIR / "context_residual.npy",
    residual
)


# ============================================================
# REFERENCE PLANE VISUALIZATION
# ============================================================

plt.figure(figsize=(8, 6))

plt.imshow(reference_plane)

plt.colorbar(
    label="Reference Depth"
)

plt.title(
    "Estimated Road Reference Plane"
)

plt.axis("off")

plt.tight_layout()

plt.savefig(
    OUTPUT_DIR / "context_reference_plane.png",
    dpi=200
)

plt.show()


# ============================================================
# RESIDUAL VISUALIZATION
# ============================================================

plt.figure(figsize=(8, 6))

plt.imshow(
    residual,
    cmap="coolwarm"
)

plt.colorbar(
    label="Depth Residual"
)

plt.title(
    "Depth Difference from Reference Plane"
)

plt.axis("off")

plt.tight_layout()

plt.savefig(
    OUTPUT_DIR / "context_residual.png",
    dpi=200
)

plt.show()


# ============================================================
# DONE
# ============================================================

print("\nFiles saved:")

print(
    OUTPUT_DIR /
    "context_reference_plane.npy"
)

print(
    OUTPUT_DIR /
    "context_residual.npy"
)

print(
    OUTPUT_DIR /
    "context_reference_plane.png"
)

print(
    OUTPUT_DIR /
    "context_residual.png"
)

print(
    "\nREFERENCE PLANE CALCULATION COMPLETE"
)