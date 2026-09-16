from typing import List

from models import RepairPriorityInput, RepairPriorityPrediction


def calculate_priority_score(defect: RepairPriorityInput) -> float:
    score = 0.0

    if defect.months_to_failure is not None:
        if defect.months_to_failure <= 2:
            score += 40
        elif defect.months_to_failure <= 6:
            score += 25
        else:
            score += 10
    else:
        if defect.risk_level == "HIGH":
            score += 40
        elif defect.risk_level == "MEDIUM":
            score += 25
        else:
            score += 10

    depth_score = min(defect.max_depth / 10, 1) * 20
    volume_score = min(defect.volume_liters / 50, 1) * 15
    traffic_score = (defect.traffic_density_index / 10) * 15

    crack_score = min(defect.previous_cracks / 10, 1) * 10

    score += depth_score
    score += volume_score
    score += traffic_score
    score += crack_score

    return round(min(score, 100), 2)


def get_priority(score: float) -> str:
    if score >= 75:
        return "URGENT"
    elif score >= 50:
        return "HIGH"
    elif score >= 25:
        return "MEDIUM"
    else:
        return "LOW"


def get_recommended_action(priority: str) -> str:
    actions = {
        "URGENT": "Immediate inspection and repair required.",
        "HIGH": "Schedule repair at the earliest available opportunity.",
        "MEDIUM": "Plan maintenance and monitor the defect.",
        "LOW": "Continue monitoring during routine road inspections."
    }

    return actions[priority]


def prioritize_defects(
    defects: List[RepairPriorityInput]
) -> List[RepairPriorityPrediction]:

    results = []

    for defect in defects:
        score = calculate_priority_score(defect)
        priority = get_priority(score)
        action = get_recommended_action(priority)

        results.append(
            RepairPriorityPrediction(
                defect_id=defect.defect_id,
                location=defect.location,
                months_to_failure=defect.months_to_failure,
                risk_level=defect.risk_level,
                priority_score=score,
                priority=priority,
                recommended_action=action
            )
        )

    results.sort(
        key=lambda x: x.priority_score,
        reverse=True
    )

    return results