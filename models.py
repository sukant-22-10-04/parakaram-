from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, EmailStr, Field, validator


class DefectInput(BaseModel):
    defect_id: Optional[str] = Field(
        default=None,
        description="Optional client-side ID so the response can be re-matched to the input."
    )
    max_depth: float = Field(..., gt=0, description="Maximum pothole/crack depth in cm.")
    volume_liters: float = Field(..., ge=0, description="Estimated volume of the defect in liters.")
    traffic_density_index: float = Field(
        ...,
        ge=0,
        le=10,
        description="Normalized traffic density score for the road segment."
    )
    previous_cracks: int = Field(
        ...,
        ge=0,
        description="Count of previously logged cracks at this location."
    )


class DefectPrediction(DefectInput):
    months_to_failure: float = Field(
        ...,
        description="Predicted number of months until this defect causes road failure."
    )
    risk_level: str = Field(
        ...,
        description="Risk bucket derived from months_to_failure."
    )


class PredictDegradationRequest(BaseModel):
    defects: List[DefectInput] = Field(..., min_items=1)


class PredictDegradationResponse(BaseModel):
    predictions: List[DefectPrediction]
    model_version: str


class HighRiskDefect(BaseModel):
    location: str
    max_depth: float
    volume_liters: float
    months_to_failure: Optional[float] = None


class NotifyAuthorityRequest(BaseModel):
    defects: List[HighRiskDefect] = Field(..., min_items=1)
    recipient_email: EmailStr

    @validator("defects")
    def limit_defects_for_prompt(cls, v):
        if len(v) > 25:
            raise ValueError("Send at most 25 defects per notification request; batch larger sets.")
        return v


class NotifyAuthorityResponse(BaseModel):
    recipient_email: EmailStr
    summary: str
    generated_at: datetime = Field(default_factory=datetime.utcnow)


class GenerateTenderRequest(BaseModel):
    contract_id: str
    defect_ids: List[str] = Field(..., min_items=1)


class TenderDefectLine(BaseModel):
    defect_id: str
    location: str
    depth_cm: float
    volume_liters: float
    asphalt_required_kg: float


class TenderPayload(BaseModel):
    contract_id: str
    generated_at: datetime = Field(default_factory=datetime.utcnow)
    total_asphalt_required_kg: float
    defect_lines: List[TenderDefectLine]


class GenerateTenderResponse(BaseModel):
    status: str
    webhook_status_code: int
    tender_payload: TenderPayload


class RepairPriorityInput(BaseModel):
    defect_id: Optional[str] = None
    location: str
    max_depth: float = Field(..., gt=0)
    volume_liters: float = Field(..., ge=0)
    traffic_density_index: float = Field(..., ge=0, le=10)
    previous_cracks: int = Field(..., ge=0)
    months_to_failure: Optional[float] = None
    risk_level: Optional[str] = None


class RepairPriorityPrediction(BaseModel):
    defect_id: Optional[str] = None
    location: str
    months_to_failure: Optional[float] = None
    risk_level: Optional[str] = None
    priority_score: float
    priority: str
    recommended_action: str


class PrioritizeRepairsRequest(BaseModel):
    defects: List[RepairPriorityInput] = Field(..., min_items=1)


class PrioritizeRepairsResponse(BaseModel):
    defects: List[RepairPriorityPrediction]