# SmartLog Generator

SmartLog Generator is a full-stack web application for creating **synthetic cybersecurity and IT operations logs**. You can mix multiple log categories and severity profiles, preview results in the browser, view analytics charts, **download** exports in several formats, or **upload** exports directly to a fixed folder for downstream tools (for example CyberThreatMPI).

## Features

- **Log types (multi-select):** Web, network, system, security, and IoT. The requested **total count** is split evenly across the selected types, then rows are shuffled for a mixed preview.
- **Severity (multi-select):** Any combination of low, medium, and high. Each generated event samples severity using your selection.
- **Security options:** Optional attack-type filters when **security** is included among log types.
- **Date range, IP range, anomalies, and noise** for more realistic datasets.
- **Export formats:** TXT, JSON, CSV, Excel (XLSX via `format=csv` + `excel=true`), and PDF.
- **Downloads:** In supported browsers, “Save as” can use the system dialog so you pick folder and filename; otherwise the browser’s default download behavior is used.
- **Upload to analyzer folder:** Server-side copy of the current generation into a configurable directory (for integration with Log Analyser / CyberThreatMPI).
- **Analytics API:** Aggregate distributions by log type and severity/threat level.
- **Dark mode** in the web UI.

## Project layout

| Path | Purpose |
|------|---------|
| `backend/` | FastAPI app, log generation, export, storage |
| `frontend/` | React + TypeScript + Vite + Tailwind + Chart.js |
| `exports/downloads/` | Temporary files produced by `GET /download/...` |
| `exports/history/` | Persisted generations (`{generation_id}.json`) |

## Prerequisites

- **Python** 3.10+ recommended  
- **Node.js** 18+ and npm  
- Windows paths in the default upload directory are optional; override with `CYBERTHREAT_UPLOAD_DIR` on any OS.

## Quick start

### 1. Backend

From the **Log Generator** project root (the folder that contains `backend/`):

```bash
pip install -r backend/requirements.txt
uvicorn backend.main:app --host 0.0.0.0 --port 8000
```

The API listens on `http://localhost:8000` by default. Interactive docs: `http://localhost:8000/docs`.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev -- --host 0.0.0.0 --port 5173
```

Open `http://localhost:5173` in the browser.

### Production build (frontend)

```bash
cd frontend
npm run build
npm run preview
```

Serve the `frontend/dist/` output with any static host; set `VITE_API_URL` at build time so the UI points to your API.

## Environment variables

### Backend

| Variable | Description |
|----------|-------------|
| `PORT` | Used only if you run `python -m backend.main` / the embedded `uvicorn` entry (default `8000`). |
| `CORS_ORIGINS` | Comma-separated allowed origins (default `*`). Use explicit origins in production, e.g. `http://localhost:5173,https://myapp.example`. |
| `CYBERTHREAT_UPLOAD_DIR` | Directory where `POST /upload-to-analyzer` writes files. If unset, a default path under the PC Lab CyberThreatMPI project is used (see `backend/main.py`). **Set this** when the API runs on another machine or drive. |

### Frontend (Vite)

| Variable | Description |
|----------|-------------|
| `VITE_API_URL` | Base URL of the FastAPI server (default `http://localhost:8000`). |

Create `frontend/.env` for local dev, for example:

```env
VITE_API_URL=http://localhost:8000
```

## API reference

### `POST /generate-logs`

Creates a batch of logs and returns them with a `generation_id` used for download and upload.

**Request body (JSON)** — main fields:

| Field | Type | Notes |
|-------|------|--------|
| `log_types` | string[] | Required, min length 1. Values: `web`, `network`, `system`, `security`, `iot`. |
| `severities` | string[] | Required, min length 1. Values: `low`, `medium`, `high`. |
| `count` | integer | 1–1000. |
| `start_date`, `end_date` | date (`YYYY-MM-DD`) | Inclusive range; `end_date` ≥ `start_date`. |
| `ip_range` | string \| null | Optional CIDR, `start-end` IPv4 range, or single IPv4. |
| `attack_types` | string[] \| null | Optional; relevant when `security` is in `log_types`. |
| `include_anomalies` | boolean | |
| `include_noise` | boolean | |

**Example:**

```json
{
  "log_types": ["web", "security"],
  "severities": ["medium", "high"],
  "count": 200,
  "start_date": "2026-03-01",
  "end_date": "2026-03-29",
  "ip_range": null,
  "attack_types": ["Brute Force", "DDoS"],
  "include_anomalies": true,
  "include_noise": true
}
```

**Response (summary):** `generation_id`, `log_types`, `count`, `logs`, `summary`.

### `GET /download/{format}`

Streams an export for a saved generation.

- **Path:** `format` ∈ `txt`, `json`, `csv`, `pdf`.
- **Query:** `request_id` (required) — same as `generation_id` from `POST /generate-logs`.
- **Query:** `excel` — if `true` and `format=csv`, the file is **XLSX** (Excel).

Example: `GET /download/csv?request_id=<uuid>&excel=true`

### `POST /upload-to-analyzer`

Writes the same export as download would produce, but directly to **`CYBERTHREAT_UPLOAD_DIR`** (or the built-in default). Intended for a **local or trusted** server that can write to your analyzer ingest folder.

- **Query:** `request_id` (required), `format` (`txt` \| `json` \| `csv` \| `pdf`), optional `excel` for XLSX when `format=csv`.
- **Response:** JSON with `ok`, `path`, `filename`.

### `GET /analytics`

Returns aggregate stats and recent generation IDs (`total_logs`, `log_type_distribution`, `threat_level_distribution`, `recent_generation_ids`).

## Tech stack

- **Backend:** FastAPI, Pydantic, Faker, pandas, ReportLab, openpyxl, Uvicorn  
- **Frontend:** React 19, React Router, Axios, Tailwind CSS, Chart.js, Vite, TypeScript  

## License / academic use

This project is suitable for coursework and lab demos (e.g. PC Lab — Log Analyser). Adjust paths and environment variables for your own deployment.
