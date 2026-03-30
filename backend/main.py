from __future__ import annotations

import os
import uuid
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse

from .log_generator import generate_logs
from .models import AnalyticsResponse, GenerateLogsRequest, GenerateLogsResponse
from .utils.exporter import export_logs
from .utils.storage import storage


app = FastAPI(title="SmartLog Generator", version="1.0.0")

origins_env = os.getenv("CORS_ORIGINS", "*")
origins = [o.strip() for o in origins_env.split(",") if o.strip()]

allow_credentials = False if origins == ["*"] else True

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins if origins != ["*"] else ["*"],
    allow_credentials=allow_credentials,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(HTTPException)
async def http_exception_handler(_request: Request, exc: HTTPException):
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception):
    # Avoid leaking internals; return a stable error format.
    return JSONResponse(status_code=500, content={"detail": f"Internal error: {str(exc)}"})


@app.post("/generate-logs", response_model=GenerateLogsResponse)
def generate_logs_endpoint(payload: GenerateLogsRequest) -> GenerateLogsResponse:
    generation_id, logs = generate_logs(payload)
    storage.save(generation_id, logs)

    summary = {
        "count": len(logs),
        "log_types": payload.log_types,
        "severities": payload.severities,
        "generated_for": {
            "start_date": payload.start_date.isoformat(),
            "end_date": payload.end_date.isoformat(),
        },
    }

    return GenerateLogsResponse(
        generation_id=generation_id,
        log_types=payload.log_types,
        count=len(logs),
        logs=logs,
        summary=summary,
    )


@app.get("/download/{format}")
def download_endpoint(
    format: str,
    request_id: Optional[str] = Query(None, description="generation_id from /generate-logs"),
    excel: bool = Query(False, description="If true and format=csv, export as Excel (.xlsx)"),
):
    # Validate inputs at API boundary
    if request_id is None:
        raise HTTPException(status_code=400, detail="request_id query parameter is required")

    fmt = format.lower().strip()
    if fmt not in {"txt", "json", "csv", "pdf"}:
        raise HTTPException(status_code=400, detail="format must be one of: txt/json/csv/pdf")

    logs = storage.load(request_id)
    if not logs:
        raise HTTPException(status_code=404, detail="No logs found for the given request_id")

    downloads_dir = Path(__file__).resolve().parents[1] / "exports" / "downloads"
    downloads_dir.mkdir(parents=True, exist_ok=True)

    ext = fmt
    if fmt == "csv" and excel:
        ext = "xlsx"
    out_path = downloads_dir / f"smartlog_{request_id}.{ext}"

    export_logs(logs, fmt, out_path, excel=excel)

    media_type = {
        "txt": "text/plain",
        "json": "application/json",
        "csv": "text/csv",
        "pdf": "application/pdf",
        "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }[ext]

    return FileResponse(
        out_path,
        media_type=media_type,
        filename=out_path.name,
    )


CYBERTHREAT_UPLOAD_DIR_DEFAULT = (
    r"D:\6th sem materials\PC Lab\Log Analyser Project\CyberThreatMPI\Uploads_From_Log_Generator"
)


@app.post("/upload-to-analyzer")
def upload_to_analyzer_endpoint(
    request_id: Optional[str] = Query(None, description="generation_id from /generate-logs"),
    format: str = Query("txt", description="Export format: txt/json/csv/pdf"),
    excel: bool = Query(False, description="If true and format=csv, export as Excel (.xlsx)"),
):
    """Save the generated log export to the CyberThreatMPI ingest folder (server-side copy)."""
    if request_id is None:
        raise HTTPException(status_code=400, detail="request_id query parameter is required")

    fmt = format.lower().strip()
    if fmt not in {"txt", "json", "csv", "pdf"}:
        raise HTTPException(status_code=400, detail="format must be one of: txt/json/csv/pdf")

    logs = storage.load(request_id)
    if not logs:
        raise HTTPException(status_code=404, detail="No logs found for the given request_id")

    upload_dir = Path(os.getenv("CYBERTHREAT_UPLOAD_DIR", CYBERTHREAT_UPLOAD_DIR_DEFAULT))
    upload_dir.mkdir(parents=True, exist_ok=True)

    ext = fmt
    if fmt == "csv" and excel:
        ext = "xlsx"
    out_path = upload_dir / f"smartlog_{request_id}.{ext}"

    export_logs(logs, fmt, out_path, excel=excel)

    return {"ok": True, "path": str(out_path), "filename": out_path.name}


@app.get("/analytics", response_model=AnalyticsResponse)
def analytics_endpoint() -> AnalyticsResponse:
    analytics = storage.compute_analytics()
    return AnalyticsResponse(**analytics)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("PORT", "8000")))

