from pathlib import Path

import numpy as np
import matplotlib.pyplot as plt


# Paths
DEPTH_PATH = Path("model2/depth/pothole_0_depth.npy")
OUTPUT_PATH = Path("model2/depth/pothole_0_depth.png")


# Load depth map
depth = np.load(DEPTH_PATH)

print(f"Loaded depth map: {depth.shape}")
print(f"Minimum depth value: {depth.min():.6f}")
print(f"Maximum depth value: {depth.max():.6f}")


# Normalize for visualization
depth_normalized = (depth - depth.min()) / (
    depth.max() - depth.min() + 1e-8
)


# Create visualization
plt.figure(figsize=(8, 6))

plt.imshow(depth_normalized)
plt.colorbar(label="Relative Depth")
plt.title("Depth Anything V2 - Pothole Depth Map")
plt.axis("off")

plt.tight_layout()
plt.savefig(OUTPUT_PATH, dpi=200)
plt.show()

print(f"\nDepth visualization saved to:")
print(OUTPUT_PATH)