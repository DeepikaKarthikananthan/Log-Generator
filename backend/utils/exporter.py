from __future__ import annotations

import json
from pathlib import Path
from typing import Iterable, List, Literal, Tuple

import pandas as pd
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

from ..models import LogEntry


EXPORT_ROOT = Path(__file__).resolve().parents[2] / "exports"
EXPORT_ROOT.mkdir(parents=True, exist_ok=True)


def _normalize_logs(logs: Iterable[LogEntry]) -> List[dict]:
    return [l.model_dump(mode="json") for l in logs]


def export_to_txt(logs: List[LogEntry], out_path: Path) -> None:
    lines = []
    for l in logs:
        # One event per line (human-readable).
        lines.append(
            f"{l.timestamp.isoformat()} | {l.ip} | {l.event_type} | port={l.port} | status={l.status} | severity={l.severity} | {l.message}"
        )
    out_path.write_text("\n".join(lines), encoding="utf-8")


def export_to_json(logs: List[LogEntry], out_path: Path) -> None:
    out_path.write_text(json.dumps([l.model_dump(mode="json") for l in logs], ensure_ascii=False), encoding="utf-8")


def export_to_csv(logs: List[LogEntry], out_path: Path) -> None:
    df = pd.DataFrame(_normalize_logs(logs))
    df.to_csv(out_path, index=False, encoding="utf-8")


def export_to_excel(logs: List[LogEntry], out_path: Path) -> None:
    df = pd.DataFrame(_normalize_logs(logs))
    # Note: Excel generation can be slow for huge tables, but this meets the requirement.
    df.to_excel(out_path, index=False)


def export_to_pdf(logs: List[LogEntry], out_path: Path) -> None:
    # Keep the PDF stable and fast by drawing text line-by-line.
    # For very large logs, consider limiting rows in a future iteration.
    c = canvas.Canvas(str(out_path), pagesize=A4)
    width, height = A4
    left_margin = 40
    top = height - 40
    line_height = 10
    max_chars = 110

    def wrap_text(text: str) -> List[str]:
        if len(text) <= max_chars:
            return [text]
        # Simple chunking for predictable output.
        return [text[i : i + max_chars] for i in range(0, len(text), max_chars)]

    c.setFont("Helvetica", 9)
    c.drawString(left_margin, top, f"SmartLog Generator Export - {len(logs)} events")

    y = top - 20
    for idx, l in enumerate(logs, start=1):
        raw_line = (
            f"{idx}. {l.timestamp.isoformat()} | {l.ip} | {l.event_type} | port={l.port} | "
            f"status={l.status} | severity={l.severity} | {l.message}"
        )
        for part in wrap_text(raw_line):
            if y <= 30:
                c.showPage()
                c.setFont("Helvetica", 9)
                y = height - 40
            c.drawString(left_margin, y, part)
            y -= line_height

    c.save()


DownloadFormat = Literal["txt", "json", "csv", "pdf"]


def export_logs(logs: List[LogEntry], format: DownloadFormat, out_path: Path, *, excel: bool = False) -> None:
    if format == "txt":
        export_to_txt(logs, out_path)
    elif format == "json":
        export_to_json(logs, out_path)
    elif format == "csv":
        if excel:
            export_to_excel(logs, out_path)
        else:
            export_to_csv(logs, out_path)
    elif format == "pdf":
        export_to_pdf(logs, out_path)
    else:
        raise ValueError(f"Unsupported format: {format}")

