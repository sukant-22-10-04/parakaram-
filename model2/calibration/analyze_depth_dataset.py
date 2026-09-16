from pathlib import Path
import numpy as np
import pandas as pd

CSV_PATH = Path("model2/calibration/calibration_data.csv")

print("=" * 70)
print("DEPTH DATASET ANALYSIS")
print("=" * 70)

df = pd.read_csv(CSV_PATH)

print(f"\nTotal valid samples: {len(df)}")

columns = [
    "polygon_pixels",
    "valid_depth_pixels",
    "depth_min",
    "depth_max",
    "depth_mean",
    "depth_median",
]

print("\n" + "-" * 70)
print("DATASET STATISTICS")
print("-" * 70)

for col in columns:
    values = df[col].dropna()

    print(f"\n{col}")
    print(f"  Minimum : {values.min():.4f}")
    print(f"  Maximum : {values.max():.4f}")
    print(f"  Mean    : {values.mean():.4f}")
    print(f"  Median  : {values.median():.4f}")
    print(f"  Std Dev : {values.std():.4f}")

print("\n" + "-" * 70)
print("DEPTH PERCENTILES")
print("-" * 70)

depth_values = df["depth_mean"].dropna()

for percentile in [1, 5, 10, 25, 50, 75, 90, 95, 99]:
    value = np.percentile(depth_values, percentile)
    print(f"{percentile:>2}th percentile : {value:.4f}")

print("\n" + "-" * 70)
print("OUTLIER CHECK")
print("-" * 70)

q1 = depth_values.quantile(0.25)
q3 = depth_values.quantile(0.75)

iqr = q3 - q1

lower_bound = q1 - 1.5 * iqr
upper_bound = q3 + 1.5 * iqr

outliers = df[
    (df["depth_mean"] < lower_bound)
    | (df["depth_mean"] > upper_bound)
]

print(f"Q1          : {q1:.4f}")
print(f"Q3          : {q3:.4f}")
print(f"IQR         : {iqr:.4f}")
print(f"Lower bound : {lower_bound:.4f}")
print(f"Upper bound : {upper_bound:.4f}")
print(f"Outliers    : {len(outliers)}")

print("\nTop 10 highest mean-depth samples:")

top_10 = df.nlargest(10, "depth_mean")

for index, row in top_10.iterrows():
    print(
        f"\n{row['image']}"
        f"\n  Mean depth: {row['depth_mean']:.4f}"
        f"\n  Min depth : {row['depth_min']:.4f}"
        f"\n  Max depth : {row['depth_max']:.4f}"
    )

print("\n" + "=" * 70)
print("ANALYSIS COMPLETE")
print("=" * 70)