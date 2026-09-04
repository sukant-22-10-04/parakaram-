from pathlib import Path

import numpy as np


# ============================================================
# PATHS
# ============================================================

MEASUREMENTS_PATH = Path(
    "model2/measurements/pothole_area_volume.txt"
)

OUTPUT_DIR = Path(
    "model2/severity"
)

OUTPUT_DIR.mkdir(
    parents=True,
    exist_ok=True
)


# ============================================================
# LOAD MEASUREMENTS
# ============================================================

print("=" * 60)
print("POTHOLE SEVERITY CLASSIFICATION")
print("=" * 60)


if not MEASUREMENTS_PATH.exists():

    raise FileNotFoundError(
        f"Measurement file not found:\n"
        f"{MEASUREMENTS_PATH}"
    )


# ============================================================
# PARSE MEASUREMENT FILE
# ============================================================

measurements = {}


with open(
    MEASUREMENTS_PATH,
    "r"
) as f:

    for line in f:

        line = line.strip()

        if ":" not in line:
            continue

        key, value = line.split(
            ":",
            1
        )

        measurements[
            key.strip()
        ] = value.strip()


# ============================================================
# EXTRACT VALUES
# ============================================================

def extract_number(
    text
):

    return float(
        text.split()[0]
    )


try:

    cavity_pixels = extract_number(
        measurements[
            "Cavity pixels"
        ]
    )

    area = extract_number(
        measurements[
            "Cavity area"
        ]
    )

    mean_depth = extract_number(
        measurements[
            "Mean depth deviation"
        ]
    )

    median_depth = extract_number(
        measurements[
            "Median depth deviation"
        ]
    )

    max_depth = extract_number(
        measurements[
            "Maximum depth deviation"
        ]
    )

    volume = extract_number(
        measurements[
            "Relative cavity volume"
        ]
    )

except KeyError as e:

    raise RuntimeError(
        f"Required measurement missing: {e}"
    )


# ============================================================
# DISPLAY MEASUREMENTS
# ============================================================

print("\nInput measurements:")

print(
    f"Cavity pixels       : "
    f"{cavity_pixels:.0f}"
)

print(
    f"Cavity area         : "
    f"{area:.2f} pixel^2"
)

print(
    f"Mean depth          : "
    f"{mean_depth:.6f}"
)

print(
    f"Median depth        : "
    f"{median_depth:.6f}"
)

print(
    f"Maximum depth       : "
    f"{max_depth:.6f}"
)

print(
    f"Relative volume     : "
    f"{volume:.6f}"
)


# ============================================================
# RELATIVE SEVERITY THRESHOLDS
# ============================================================
#
# IMPORTANT:
#
# These thresholds are NOT physical road-engineering
# standards.
#
# They are provisional thresholds for the current
# relative-depth prototype.
#
# They will be replaced after metric calibration.
#
# ============================================================


# Maximum relative depth
#
# Low      : < 1.0
# Moderate : 1.0 - 2.0
# High     : > 2.0

DEPTH_LOW = 1.0
DEPTH_HIGH = 2.0


# Relative cavity volume
#
# Low      : < 5000
# Moderate : 5000 - 15000
# High     : > 15000

VOLUME_LOW = 5000
VOLUME_HIGH = 15000


# Cavity area
#
# Low      : < 3000 pixels
# Moderate : 3000 - 7000 pixels
# High     : > 7000 pixels

AREA_LOW = 3000
AREA_HIGH = 7000


# ============================================================
# CALCULATE INDIVIDUAL SCORES
# ============================================================

def score_from_thresholds(
    value,
    low_threshold,
    high_threshold
):

    if value < low_threshold:

        return 1

    elif value < high_threshold:

        return 2

    else:

        return 3


depth_score = score_from_thresholds(
    max_depth,
    DEPTH_LOW,
    DEPTH_HIGH
)


volume_score = score_from_thresholds(
    volume,
    VOLUME_LOW,
    VOLUME_HIGH
)


area_score = score_from_thresholds(
    area,
    AREA_LOW,
    AREA_HIGH
)


# ============================================================
# PRINT INDIVIDUAL SCORES
# ============================================================

print("\nIndividual severity scores:")

print(
    f"Depth score  : "
    f"{depth_score}/3"
)

print(
    f"Area score   : "
    f"{area_score}/3"
)

print(
    f"Volume score : "
    f"{volume_score}/3"
)


# ============================================================
# WEIGHTED SEVERITY SCORE
# ============================================================
#
# Depth is given the highest weight because
# pothole depth is an important indicator of
# cavity severity.
#
# Area and volume provide additional information.
#
# ============================================================

weighted_score = (

    0.50 * depth_score

    + 0.25 * area_score

    + 0.25 * volume_score
)


print(
    "\nWeighted severity score:"
)

print(
    f"{weighted_score:.3f} / 3.000"
)


# ============================================================
# FINAL SEVERITY CLASS
# ============================================================

if weighted_score < 1.5:

    severity = "LOW"

elif weighted_score < 2.25:

    severity = "MEDIUM"

else:

    severity = "HIGH"


# ============================================================
# CONFIDENCE-LIKE INDICATOR
# ============================================================
#
# This is NOT statistical model confidence.
#
# It simply indicates how strongly the three
# measurements agree on the severity category.
#
# ============================================================

scores = np.array(
    [
        depth_score,
        area_score,
        volume_score
    ],
    dtype=float
)


score_range = (
    scores.max()
    - scores.min()
)


if score_range == 0:

    consistency = "HIGH"

elif score_range == 1:

    consistency = "MODERATE"

else:

    consistency = "LOW"


# ============================================================
# FINAL RESULT
# ============================================================

print("\n" + "=" * 60)

print(
    f"FINAL SEVERITY: {severity}"
)

print(
    f"Measurement consistency: "
    f"{consistency}"
)

print(
    "=" * 60
)


# ============================================================
# EXPLANATION
# ============================================================

if severity == "LOW":

    explanation = (
        "The pothole shows relatively small "
        "depth, area and/or volume characteristics."
    )

elif severity == "MEDIUM":

    explanation = (
        "The pothole shows moderate relative "
        "depth, area and volume characteristics."
    )

else:

    explanation = (
        "The pothole shows large relative "
        "depth, area and volume characteristics."
    )


print(
    "\nExplanation:"
)

print(
    explanation
)


# ============================================================
# SAVE RESULT
# ============================================================

OUTPUT_FILE = (
    OUTPUT_DIR
    / "pothole_severity.txt"
)


with open(
    OUTPUT_FILE,
    "w"
) as f:

    f.write(
        "POTHOLE SEVERITY CLASSIFICATION\n"
    )

    f.write(
        "===============================\n\n"
    )

    f.write(
        "INPUT MEASUREMENTS\n"
    )

    f.write(
        "------------------\n"
    )

    f.write(
        f"Cavity pixels: "
        f"{cavity_pixels:.0f}\n"
    )

    f.write(
        f"Cavity area: "
        f"{area:.2f} pixel^2\n"
    )

    f.write(
        f"Mean depth deviation: "
        f"{mean_depth:.6f}\n"
    )

    f.write(
        f"Median depth deviation: "
        f"{median_depth:.6f}\n"
    )

    f.write(
        f"Maximum depth deviation: "
        f"{max_depth:.6f}\n"
    )

    f.write(
        f"Relative cavity volume: "
        f"{volume:.6f}\n\n"
    )

    f.write(
        "INDIVIDUAL SCORES\n"
    )

    f.write(
        "-----------------\n"
    )

    f.write(
        f"Depth score: "
        f"{depth_score}/3\n"
    )

    f.write(
        f"Area score: "
        f"{area_score}/3\n"
    )

    f.write(
        f"Volume score: "
        f"{volume_score}/3\n\n"
    )

    f.write(
        "FINAL CLASSIFICATION\n"
    )

    f.write(
        "--------------------\n"
    )

    f.write(
        f"Weighted score: "
        f"{weighted_score:.3f}/3.000\n"
    )

    f.write(
        f"Severity: "
        f"{severity}\n"
    )

    f.write(
        f"Measurement consistency: "
        f"{consistency}\n\n"
    )

    f.write(
        "EXPLANATION\n"
    )

    f.write(
        "-----------\n"
    )

    f.write(
        explanation
        + "\n\n"
    )

    f.write(
        "IMPORTANT NOTE\n"
    )

    f.write(
        "---------------\n"
    )

    f.write(
        "Severity thresholds are provisional and "
        "based on relative Depth Anything V2 "
        "measurements. They are not physical "
        "road-engineering standards.\n"
    )

    f.write(
        "Metric calibration is required before "
        "reporting real-world depth, area, or "
        "volume units.\n"
    )


print(
    "\nResult saved to:"
)

print(
    OUTPUT_FILE
)


print(
    "\nSEVERITY CLASSIFICATION COMPLETE"
)