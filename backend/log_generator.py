from __future__ import annotations

import random
import uuid
from datetime import date, datetime, time, timedelta, timezone
from ipaddress import IPv4Address, IPv4Network
from typing import List, Optional, Tuple

from faker import Faker

from .models import GenerateLogsRequest, LogEntry, LogType, SeverityLevel


fake = Faker()


def _random_datetime_between(start_d: date, end_d: date) -> datetime:
    start_dt = datetime.combine(start_d, time.min).replace(tzinfo=timezone.utc)
    end_dt = datetime.combine(end_d, time.max).replace(tzinfo=timezone.utc)
    delta = end_dt - start_dt
    seconds = random.randint(0, int(delta.total_seconds()))
    return start_dt + timedelta(seconds=seconds)


def _severity_to_weight(severity: SeverityLevel) -> Tuple[int, int, int]:
    # Returns relative weights for low/medium/high when sampling.
    # Higher requested severity makes high events more common.
    if severity == "low":
        return (80, 20, 5)
    if severity == "medium":
        return (40, 55, 20)
    return (10, 30, 80)


def _sample_severity(requested: SeverityLevel, *, anomalies: bool) -> SeverityLevel:
    w_low, w_med, w_high = _severity_to_weight(requested)
    if anomalies:
        # Shift towards higher severity in anomalous events.
        w_low = int(w_low * 0.5)
        w_med = int(w_med * 0.75)
        w_high = int(w_high * 1.5)
    return random.choices(["low", "medium", "high"], weights=[w_low, w_med, w_high], k=1)[0]  # type: ignore[return-value]


def _sample_severity_from_levels(levels: List[SeverityLevel], *, anomalies: bool) -> SeverityLevel:
    return _sample_severity(random.choice(levels), anomalies=anomalies)


def _parse_ip_range(ip_range: Optional[str]) -> Optional[Tuple[int, int]]:
    if not ip_range:
        return None

    ip_range = ip_range.strip()
    try:
        if "/" in ip_range:
            net = IPv4Network(ip_range, strict=False)
            start_int = int(net.network_address)
            end_int = int(net.broadcast_address)
            return start_int, end_int

        if "-" in ip_range:
            start_s, end_s = [p.strip() for p in ip_range.split("-", 1)]
            start_int = int(IPv4Address(start_s))
            end_int = int(IPv4Address(end_s))
            if end_int < start_int:
                start_int, end_int = end_int, start_int
            return start_int, end_int

        # If it's a single IP, treat as degenerate range
        start_int = int(IPv4Address(ip_range))
        return start_int, start_int
    except Exception:
        # Let API layer handle invalid formats; this generator assumes validation already happened.
        return None


def _random_ip(ip_range: Optional[str]) -> str:
    r = _parse_ip_range(ip_range)
    if not r:
        return fake.ipv4_public()
    start_int, end_int = r
    ip_int = random.randint(start_int, end_int)
    return str(IPv4Address(ip_int))


def _maybe_inject_noise(include_noise: bool) -> Optional[str]:
    if not include_noise:
        return None
    if random.random() < 0.25:
        return f" noise:{fake.bothify(text='??##', letters='abcdefghijklmnopqrstuvwxyz')}"
    return None


def _common_fields(req: GenerateLogsRequest, log_type: LogType) -> tuple[datetime, str, SeverityLevel]:
    anomalies = req.include_anomalies and random.random() < 0.18
    severity = _sample_severity_from_levels(req.severities, anomalies=anomalies)
    return _random_datetime_between(req.start_date, req.end_date), _random_ip(req.ip_range), severity


_WEB_URLS = [
    "/",
    "/login",
    "/dashboard",
    "/api/auth",
    "/api/users",
    "/api/orders",
    "/api/search?q={q}",
    "/status",
    "/admin",
    "/settings",
]

_WEB_METHODS = ["GET", "POST", "PUT", "DELETE", "PATCH"]


def _generate_web(req: GenerateLogsRequest, count: int, generation_id: str) -> List[LogEntry]:
    logs: List[LogEntry] = []
    for _ in range(count):
        ts, ip, sev = _common_fields(req, "web")
        method = random.choice(_WEB_METHODS)
        url_tmpl = random.choice(_WEB_URLS)
        if "{q}" in url_tmpl:
            url = url_tmpl.format(q=fake.word().lower())
        else:
            url = url_tmpl

        # Base probability distribution for status codes.
        if req.include_anomalies:
            anomaly = random.random() < 0.12
        else:
            anomaly = False

        if anomaly:
            status_code = random.choice([500, 502, 503, 504])
            status_str = str(status_code)
        else:
            status_code = random.choices(
                [200, 201, 204, 301, 302, 400, 401, 403, 404, 429, 500],
                weights=[55, 10, 5, 5, 4, 6, 4, 4, 6, 2, 2],
                k=1,
            )[0]
            status_str = str(status_code)

        event_type = f"{method} {url.split('?')[0]}"
        port = random.choice([80, 443])

        noise = _maybe_inject_noise(req.include_noise) or ""
        message = (
            f"[{generation_id}] {method} {url} -> {status_str} (sev={sev}){noise}"
        )

        # Additional per-severity shaping.
        if sev == "high" and random.random() < 0.35:
            message += f" suspicious-response={status_str}"

        logs.append(
            LogEntry(
                timestamp=ts,
                ip=ip,
                event_type=event_type,
                port=port,
                status=status_str,
                severity=sev,
                message=message,
                log_type="web",
            )
        )

    return logs


_NETWORK_PROTOCOLS = ["TCP", "UDP", "ICMP"]
_PORTS_BY_PROTOCOL = {
    "TCP": [22, 23, 25, 53, 80, 443, 445, 3389, 1433],
    "UDP": [53, 123, 161, 500, 4500],
    "ICMP": [-1],
}


def _generate_network(req: GenerateLogsRequest, count: int) -> List[LogEntry]:
    logs: List[LogEntry] = []
    for _ in range(count):
        ts, ip, sev = _common_fields(req, "network")
        protocol = random.choice(_NETWORK_PROTOCOLS)
        anomaly = req.include_anomalies and random.random() < 0.16

        if protocol == "ICMP":
            port = -1
            status = random.choice(["ECHO-REPLY", "ECHO-REQUEST"])
        else:
            port = random.choice(_PORTS_BY_PROTOCOL[protocol])
            status = random.choices(
                ["SENT", "RECEIVED", "DROPPED", "ACKED", "RST"],
                weights=[30, 35, 10, 20, 5],
                k=1,
            )[0]
            if anomaly:
                status = random.choice(["DROPPED", "RST"])

        event_type = f"{protocol}({port})"

        noise = _maybe_inject_noise(req.include_noise) or ""
        message = (
            f"Packet {protocol} from {ip} on port {port} status={status} sev={sev}{noise}"
        )
        if req.include_anomalies and random.random() < 0.25:
            # Inject protocol/port mismatch style anomaly.
            if protocol == "TCP" and port in [53, 123]:
                message += " anomalous=protocol-port-mismatch"
            if protocol == "UDP" and port in [80, 443]:
                message += " anomalous=protocol-port-mismatch"

        logs.append(
            LogEntry(
                timestamp=ts,
                ip=ip,
                event_type=event_type,
                port=int(port),
                status=status,
                severity=sev,
                message=message,
                log_type="network",
            )
        )
    return logs


_SYSTEM_EVENTS = [
    "CPUUsageHigh",
    "DiskUsageHigh",
    "MemoryPressure",
    "ServiceRestarted",
    "ProcessStarted",
    "ProcessExited",
    "LoginSuccess",
    "LoginFailed",
]

_HOSTS = [fake.hostname() for _ in range(60)]


def _generate_system(req: GenerateLogsRequest, count: int) -> List[LogEntry]:
    logs: List[LogEntry] = []
    for _ in range(count):
        ts, ip, sev = _common_fields(req, "system")
        host = random.choice(_HOSTS)
        event_type = random.choice(_SYSTEM_EVENTS)
        port = random.choice([0, 22, 80, 443])

        status = "OK"
        anomaly = req.include_anomalies and random.random() < 0.18
        if event_type in ["CPUUsageHigh", "DiskUsageHigh", "MemoryPressure"]:
            status = "WARN" if sev != "high" else "ERROR"
            if anomaly:
                status = "ERROR"
        elif event_type == "LoginFailed":
            status = "DENIED" if sev == "high" or anomaly else "WARN"
        elif event_type == "LoginSuccess":
            status = "OK" if sev != "low" else "WARN"
        else:
            status = "OK" if sev in ["low", "medium"] else random.choice(["OK", "WARN"])

        noise = _maybe_inject_noise(req.include_noise) or ""
        message = f"[{host}] {event_type} status={status} src={ip} sev={sev}{noise}"
        if anomaly:
            message += " action=auto-remediation"

        logs.append(
            LogEntry(
                timestamp=ts,
                ip=ip,
                event_type=event_type,
                port=int(port),
                status=status,
                severity=sev,
                message=message,
                log_type="system",
            )
        )
    return logs


_SECURITY_ATTACKS = [
    "Brute Force",
    "DDoS",
    "Malware",
    "SQL Injection",
    "Phishing",
    "Port Scan",
    "XSS",
    "Credential Stuffing",
]

_SECURITY_ACTION_STATUS = ["DETECTED", "BLOCKED", "SUCCESSFUL", "MITIGATED"]


def _generate_security(req: GenerateLogsRequest, count: int) -> List[LogEntry]:
    logs: List[LogEntry] = []
    allowed_attacks = req.attack_types or _SECURITY_ATTACKS
    if not allowed_attacks:
        allowed_attacks = _SECURITY_ATTACKS

    for _ in range(count):
        ts, ip, sev = _common_fields(req, "security")
        attack = random.choice(allowed_attacks)

        anomaly = req.include_anomalies and random.random() < 0.22
        action_status = random.choices(
            _SECURITY_ACTION_STATUS,
            weights=[45, 25, 10, 20],
            k=1,
        )[0]
        if anomaly or sev == "high":
            action_status = random.choice(["DETECTED", "BLOCKED", "SUCCESSFUL"])

        port = random.choice([21, 22, 23, 80, 443, 445, 3306, 1433, 3389])
        event_type = f"Attack:{attack}"

        noise = _maybe_inject_noise(req.include_noise) or ""
        message = (
            f"src={ip} attack={attack} port={port} action={action_status} sev={sev}{noise}"
        )
        if attack in ["Brute Force", "Credential Stuffing"] and sev == "high":
            message += " pattern=login-failures"
        if attack == "DDoS":
            message += f" peak_rps={random.randint(800, 120000)}"

        logs.append(
            LogEntry(
                timestamp=ts,
                ip=ip,
                event_type=event_type,
                port=int(port),
                status=action_status,
                severity=sev,
                message=message,
                log_type="security",
            )
        )
    return logs


_IOT_PROTOCOLS = ["MQTT", "HTTP", "CoAP"]
_IOT_DEVICE_MODELS = ["ESP32", "RaspberryPi", "Zigbee-GW", "STM32", "Tasmota"]
_IOT_SENSORS = ["temperature", "humidity", "motion", "pressure", "light"]


def _generate_iot(req: GenerateLogsRequest, count: int) -> List[LogEntry]:
    logs: List[LogEntry] = []
    for _ in range(count):
        ts, ip, sev = _common_fields(req, "iot")
        protocol = random.choice(_IOT_PROTOCOLS)
        model = random.choice(_IOT_DEVICE_MODELS)
        device_id = fake.bothify(text="dev-???-###", letters="abcdefghijklmnopqrstuvwxyz")

        anomaly = req.include_anomalies and random.random() < 0.2
        sensor = random.choice(_IOT_SENSORS)
        port = 1883 if protocol == "MQTT" else 5683 if protocol == "CoAP" else 80

        event_type = random.choice(
            ["DeviceConnected", "DeviceDisconnected", "TelemetryPublished", "FirmwareUpdate", "SensorAnomaly"]
        )
        status = random.choice(["OK", "WARN", "ERROR"])
        if event_type == "SensorAnomaly" or anomaly:
            status = "ERROR" if sev == "high" else "WARN"
            value = random.randint(100, 600) if sensor in ["temperature", "pressure"] else random.randint(0, 100)
            message = f"{device_id} model={model} sensor={sensor} value={value} protocol={protocol} status={status} sev={sev}"
        else:
            if event_type == "TelemetryPublished":
                val = random.randint(0, 100)
                message = f"{device_id} sensor={sensor} value={val} protocol={protocol} status=OK sev={sev}"
            else:
                message = f"{device_id} event={event_type} protocol={protocol} status={status} sev={sev}"

        noise = _maybe_inject_noise(req.include_noise) or ""
        message += noise

        logs.append(
            LogEntry(
                timestamp=ts,
                ip=ip,
                event_type=event_type,
                port=int(port),
                status=status,
                severity=sev,
                message=message,
                log_type="iot",
            )
        )
    return logs


def _split_count_across_types(total: int, type_count: int) -> List[int]:
    if type_count <= 0:
        return []
    base = total // type_count
    rem = total % type_count
    return [base + (i < rem) for i in range(type_count)]


def generate_logs(req: GenerateLogsRequest) -> Tuple[str, List[LogEntry]]:
    generation_id = str(uuid.uuid4())
    types = list(dict.fromkeys(req.log_types))
    n = len(types)
    allocations = _split_count_across_types(req.count, n)

    logs: List[LogEntry] = []
    for lt, c in zip(types, allocations):
        if c <= 0:
            continue
        if lt == "web":
            logs.extend(_generate_web(req, c, generation_id))
        elif lt == "network":
            logs.extend(_generate_network(req, c))
        elif lt == "system":
            logs.extend(_generate_system(req, c))
        elif lt == "security":
            logs.extend(_generate_security(req, c))
        elif lt == "iot":
            logs.extend(_generate_iot(req, c))

    random.shuffle(logs)
    return generation_id, logs

