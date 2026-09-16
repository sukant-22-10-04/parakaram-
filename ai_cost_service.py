from typing import List, Dict, Any


def estimate_repair_cost(
    defects: List[Dict[str, Any]],
    density_g_cm3: float = 2.35,
    compaction_factor: float = 1.15,
    asphalt_cost_per_tonne: float = 9500.0,
    labor_rate_per_hour: float = 450.0,
    equipment_fee: float = 1500.0
) -> Dict[str, Any]:

    total_volume = 0.0
    total_asphalt_kg = 0.0
    total_material_cost = 0.0
    total_labor_hours = 0.0
    total_labor_cost = 0.0

    defect_estimates = []

    for defect in defects:
        volume_liters = float(
            defect.get("volume_liters", 0) or 0
        )

        asphalt_kg = (
            volume_liters
            * density_g_cm3
            * compaction_factor
        )

        asphalt_tonnes = asphalt_kg / 1000.0

        material_cost = (
            asphalt_tonnes
            * asphalt_cost_per_tonne
        )

        labor_hours = max(
            0.5,
            round(asphalt_tonnes * 4.0, 1)
        )

        labor_cost = (
            labor_hours
            * labor_rate_per_hour
        )

        defect_cost = (
            material_cost
            + labor_cost
        )

        total_volume += volume_liters
        total_asphalt_kg += asphalt_kg
        total_material_cost += material_cost
        total_labor_hours += labor_hours
        total_labor_cost += labor_cost

        defect_estimates.append({
            "defect_id": defect.get("id"),
            "class": defect.get("class", "Unknown"),
            "volume_liters": round(volume_liters, 2),
            "asphalt_kg": round(asphalt_kg, 2),
            "asphalt_tonnes": round(asphalt_tonnes, 4),
            "material_cost_inr": round(material_cost, 2),
            "labor_hours": labor_hours,
            "labor_cost_inr": round(labor_cost, 2),
            "repair_cost_before_equipment_inr": round(
                defect_cost,
                2
            )
        })

    total_repair_cost = (
    total_material_cost
    + total_labor_cost
    + (equipment_fee if defects else 0.0)
)

    return {
        "total_defects": len(defects),
        "total_volume_liters": round(total_volume, 2),
        "total_asphalt_kg": round(total_asphalt_kg, 2),
        "total_asphalt_tonnes": round(
            total_asphalt_kg / 1000.0,
            4
        ),
        "total_material_cost_inr": round(
            total_material_cost,
            2
        ),
        "total_labor_hours": round(
            total_labor_hours,
            1
        ),
        "total_labor_cost_inr": round(
            total_labor_cost,
            2
        ),
        "equipment_dispatch_fee_inr": round(
            equipment_fee,
            2
        ),
        "total_repair_cost_inr": round(
            total_repair_cost,
            2
        ),
        "defect_estimates": defect_estimates
    }