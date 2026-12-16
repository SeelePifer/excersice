#!/usr/bin/env python3
"""Resume informes de OWASP ZAP, Semgrep y npm audit y abre un issue si hay hallazgos."""

import argparse
import json
import os
import re
import subprocess
import sys
from html import unescape
from pathlib import Path
from typing import Any
from urllib.parse import urlparse


def strip_html(value: str) -> str:
    text = re.sub(r"<[^>]+>", " ", value or "")
    text = unescape(text)
    return re.sub(r"\s+", " ", text).strip()


def path_only(uri: str) -> str:
    parsed = urlparse(uri)
    if parsed.scheme and parsed.path:
        return parsed.path
    return uri.split("?", 1)[0]


def load_json(path: Path) -> dict[str, Any]:
    if not path.exists():
        return {}
    data = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(data, dict):
        return data
    return {}


def from_zap(data: dict[str, Any]) -> list[dict[str, str]]:
    findings: list[dict[str, str]] = []
    for site in data.get("site") or []:
        for alert in site.get("alerts") or []:
            risk = str(alert.get("riskcode") or "0")
            if risk == "0":
                continue
            instances = alert.get("instances") or []
            places = []
            for instance in instances[:5]:
                place = path_only(str(instance.get("uri") or ""))
                if place and place not in places:
                    places.append(place)
            risk_name = { "1": "Bajo", "2": "Medio", "3": "Alto" }.get(risk, "Bajo")
            findings.append(
                {
                    "risk": risk_name,
                    "title": strip_html(str(alert.get("name") or alert.get("alert") or "Alerta")),
                    "where": ", ".join(places) or "(sin ruta)",
                    "detail": strip_html(str(alert.get("desc") or ""))[:400],
                }
            )
    return findings


def from_semgrep(data: dict[str, Any]) -> list[dict[str, str]]:
    findings: list[dict[str, str]] = []
    for result in data.get("results") or []:
        extra = result.get("extra") or {}
        severity = str(extra.get("severity") or "").upper()
        if severity not in {"ERROR", "WARNING"}:
            continue
        risk = "Alto" if severity == "ERROR" else "Medio"
        path = str(result.get("path") or "")
        line = (result.get("start") or {}).get("line")
        where = f"{path}:{line}" if line else path
        findings.append(
            {
                "risk": risk,
                "title": str(result.get("check_id") or "regla"),
                "where": where,
                "detail": strip_html(str(extra.get("message") or ""))[:400],
            }
        )
    return findings


def from_npm(data: dict[str, Any], scope: str) -> list[dict[str, str]]:
    findings: list[dict[str, str]] = []
    accepted = {"moderate": "Medio", "high": "Alto", "critical": "Alto"}
    vulnerabilities = data.get("vulnerabilities") or {}
    if not isinstance(vulnerabilities, dict):
        return findings
    for name, item in vulnerabilities.items():
        if not isinstance(item, dict):
            continue
        severity = str(item.get("severity") or "").lower()
        if severity not in accepted:
            continue
        via = item.get("via") or []
        detail = ""
        for entry in via:
            if isinstance(entry, dict) and entry.get("title"):
                detail = str(entry["title"])
                break
        findings.append(
            {
                "risk": accepted[severity],
                "title": f"{scope}: {name}",
                "where": str(item.get("range") or name),
                "detail": strip_html(detail)[:400],
            }
        )
    return findings


def collect(paths: list[Path]) -> list[dict[str, str]]:
    findings: list[dict[str, str]] = []
    for path in paths:
        data = load_json(path)
        if "site" in data:
            findings.extend(from_zap(data))
            continue
        if "results" in data:
            findings.extend(from_semgrep(data))
            continue
        if "vulnerabilities" in data:
            findings.extend(from_npm(data, path.stem))
    order = {"Alto": 0, "Medio": 1, "Bajo": 2}
    findings.sort(key=lambda item: (order.get(item["risk"], 9), item["title"]))
    return findings


def render(title: str, findings: list[dict[str, str]], commit: str, run_url: str) -> str:
    shown = findings[:40]
    lines = [
        f"Análisis automático. Commit `{commit or 'local'}`.",
        "",
        f"Corrida: {run_url or 'local'}",
        "",
        f"Hallazgos: {len(findings)}.",
        "",
    ]
    if len(findings) > len(shown):
        lines.append(f"Se listan los primeros {len(shown)}.")
        lines.append("")
    for item in shown:
        lines.append(f"### {item['risk']}: {item['title']}")
        lines.append("")
        lines.append(f"- Dónde: `{item['where']}`")
        if item["detail"]:
            lines.append(f"- Detalle: {item['detail']}")
        lines.append("")
    lines.append("Este issue lo mantiene el workflow de seguridad. Si el siguiente análisis queda limpio, se cierra.")
    text = "\n".join(lines).strip() + "\n"
    return text[:60000]


def open_issues(title: str) -> list[str]:
    result = subprocess.run(
        ["gh", "issue", "list", "--state", "open", "--limit", "100", "--json", "number,title"],
        check=True,
        capture_output=True,
        text=True,
    )
    numbers: list[str] = []
    for item in json.loads(result.stdout or "[]"):
        if item.get("title") == title:
            numbers.append(str(item["number"]))
    return numbers


def sync_issue(title: str, body_path: Path, has_findings: bool) -> None:
    subprocess.run(
        ["gh", "label", "create", "seguridad", "--color", "B60205", "--description", "Hallazgos de seguridad"],
        check=False,
        capture_output=True,
        text=True,
    )
    numbers = open_issues(title)
    if has_findings:
        if numbers:
            subprocess.run(["gh", "issue", "edit", numbers[0], "--body-file", str(body_path)], check=True)
            return
        subprocess.run(
            ["gh", "issue", "create", "--title", title, "--label", "seguridad", "--body-file", str(body_path)],
            check=True,
        )
        return
    for number in numbers:
        subprocess.run(
            [
                "gh",
                "issue",
                "close",
                number,
                "--comment",
                "El último análisis no reportó hallazgos de riesgo bajo o superior.",
            ],
            check=True,
        )


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", action="append", default=[], type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--title", required=True)
    parser.add_argument("--commit", default="")
    parser.add_argument("--run-url", default="")
    parser.add_argument("--sync-issue", action="store_true")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    findings = collect(args.input)
    args.output.write_text(render(args.title, findings, args.commit, args.run_url), encoding="utf-8")
    if args.sync_issue:
        sync_issue(args.title, args.output, bool(findings))
    if findings:
        print(f"{len(findings)} hallazgos en {args.output}", file=sys.stderr)
        return 1
    print(f"sin hallazgos ({args.output})", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
