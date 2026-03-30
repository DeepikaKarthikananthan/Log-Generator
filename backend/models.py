from __future__ import annotations

from datetime import date, datetime
from ipaddress import IPv4Address, IPv4Network
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field, field_validator


LogType = Literal["web", "network", "system", "security", "iot"]
SeverityLevel = Literal["low", "medium", "high"]


class GenerateLogsRequest(BaseModel):
    log_types: List[LogType] = Field(
        ...,
        min_length=1,
        description="One or more log categories; total count is split across them",
    )
    count: int = Field(10, ge=1, le=1000, description="Number of logs to generate")

    start_date: date = Field(..., description="Start date (inclusive)")
    end_date: date = Field(..., description="End date (inclusive)")

    # Accept either:
    # - CIDR (example: 192.168.1.0/24)
    # - Start-End (example: 192.168.1.10-192.168.1.200)
    ip_range: Optional[str] = Field(
        None, description="Optional IP range: CIDR or start-end"
    )

    severities: List[SeverityLevel] = Field(
        ...,
        min_length=1,
        description="One or more severity levels; each event samples from this set",
    )

    # Used primarily for security logs, but can be passed for other types too.
    attack_types: Optional[List[str]] = Field(
        None, description="Optional list of attack types to sample from"
    )

    include_anomalies: bool = Field(
        False, description="If true, inject anomalies into the generated stream"
    )
    include_noise: bool = Field(
        False, description="If true, inject random noise events/messages"
    )

    # Optional client metadata
    client_id: Optional[str] = Field(None, description="Optional client identifier")

    # Helpful for validation: keep invariant
    def model_post_init(self, __context: Any) -> None:
        if self.end_date < self.start_date:
            raise ValueError("end_date must be >= start_date")

    @field_validator("ip_range")
    @classmethod
    def validate_ip_range(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        s = v.strip()
        if not s:
            return None
        try:
            if "/" in s:
                IPv4Network(s, strict=False)
                return s
            if "-" in s:
                start_s, end_s = [p.strip() for p in s.split("-", 1)]
                start = IPv4Address(start_s)
                end = IPv4Address(end_s)
                # order doesn't matter; allow reversed.
                _ = int(start) <= int(end) or int(start) >= int(end)
                return s
            # Single IP
            IPv4Address(s)
            return s
        except Exception as e:
            raise ValueError("ip_range must be CIDR, start-end, or a single IPv4 address") from e


class LogEntry(BaseModel):
    # Required fields (as per spec)
    timestamp: datetime
    ip: str
    event_type: str
    port: int
    status: str
    severity: SeverityLevel
    message: str

    # Extra metadata (used by UI analytics)
    log_type: LogType


class GenerateLogsResponse(BaseModel):
    generation_id: str = Field(..., description="Server-generated id for this batch")
    log_types: List[LogType]
    count: int
    logs: List[LogEntry]
    summary: Dict[str, Any]


class AnalyticsResponse(BaseModel):
    total_logs: int
    log_type_distribution: Dict[str, int]
    threat_level_distribution: Dict[str, int]

    # Most recent generation ids (useful for UI/exports)
    recent_generation_ids: List[str]

