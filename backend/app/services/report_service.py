"""
Report Generation Service: Exports genuine CSV, JSON, and PDF reports from stored analysis records.
"""
import csv
import io
import json
from datetime import datetime, timezone
from typing import List

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle

from app.database import AnalysisRecord


def generate_csv_report(records: List[AnalysisRecord]) -> str:
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Analysis ID",
        "Modality",
        "Input Name / Snippet",
        "Status",
        "Created At (UTC)",
        "Total Detections",
        "Unique Tracked Objects",
        "Frames Processed",
        "Avg Confidence",
        "Processing Time (ms)",
        "Primary Result",
        "Category Breakdown",
    ])
    for r in records:
        writer.writerow([
            r.id,
            r.modality,
            r.input_name,
            r.status,
            r.created_at.isoformat() if r.created_at else "",
            r.total_objects or 0,
            r.unique_tracked_objects or 0,
            r.frames_processed or 0,
            f"{r.avg_confidence:.4f}" if r.avg_confidence is not None else "N/A",
            f"{r.processing_time_ms:.2f}" if r.processing_time_ms is not None else "0.00",
            r.primary_result or "",
            json.dumps(r.category_counts or {}),
        ])
    return output.getvalue()


def generate_json_report(records: List[AnalysisRecord]) -> str:
    payload = {
        "report_title": "Multimodal Plastic Pollution Detection System - Analysis Report",
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "total_records": len(records),
        "records": [
            {
                "id": r.id,
                "modality": r.modality,
                "input_name": r.input_name,
                "status": r.status,
                "created_at": r.created_at.isoformat() if r.created_at else None,
                "total_objects": r.total_objects,
                "unique_tracked_objects": r.unique_tracked_objects,
                "frames_extracted": r.frames_extracted,
                "frames_processed": r.frames_processed,
                "avg_confidence": r.avg_confidence,
                "processing_time_ms": r.processing_time_ms,
                "primary_result": r.primary_result,
                "category_counts": r.category_counts,
                "details": r.result_payload,
            }
            for r in records
        ],
    }
    return json.dumps(payload, indent=2)


def generate_pdf_report(records: List[AnalysisRecord], title: str = "Multimodal Plastic Pollution Analysis Report") -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=letter, topMargin=40, bottomMargin=40)
    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        "CustomTitle",
        parent=styles["Heading1"],
        fontSize=18,
        textColor=colors.HexColor("#14532D"),
        spaceAfter=8,
    )
    subtitle_style = ParagraphStyle(
        "CustomSub",
        parent=styles["Normal"],
        fontSize=10,
        textColor=colors.HexColor("#64748B"),
        spaceAfter=16,
    )
    section_style = ParagraphStyle(
        "SectionHeader",
        parent=styles["Heading2"],
        fontSize=13,
        textColor=colors.HexColor("#14532D"),
        spaceBefore=12,
        spaceAfter=6,
    )

    elements = [
        Paragraph(title, title_style),
        Paragraph(
            f"Generated: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S UTC')} | Records Included: {len(records)}",
            subtitle_style,
        ),
    ]

    # Summary table
    table_data = [["Modality", "Input", "Objects", "Avg Conf", "Primary Result", "Time (ms)"]]
    for r in records[:50]:
        conf_str = f"{r.avg_confidence * 100:.1f}%" if r.avg_confidence is not None else "N/A"
        short_name = (r.input_name[:28] + "...") if len(r.input_name) > 31 else r.input_name
        short_res = (r.primary_result[:26] + "...") if r.primary_result and len(r.primary_result) > 29 else (r.primary_result or "-")
        table_data.append([
            r.modality.upper(),
            short_name,
            str(r.total_objects or 0),
            conf_str,
            short_res,
            f"{r.processing_time_ms:.1f}" if r.processing_time_ms else "0",
        ])

    t = Table(table_data, colWidths=[65, 130, 55, 60, 150, 60])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#14532D")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("PADDING", (0, 0), (-1, -1), 6),
    ]))
    elements.append(t)
    elements.append(Spacer(1, 16))

    # Detailed breakdowns for individual records (up to 10)
    for idx, r in enumerate(records[:10], start=1):
        elements.append(Paragraph(f"{idx}. [{r.modality.upper()}] {r.input_name}", section_style))
        elements.append(Paragraph(
            f"<b>Analysis ID:</b> {r.id} &nbsp;|&nbsp; <b>Status:</b> {r.status} &nbsp;|&nbsp; "
            f"<b>Date:</b> {r.created_at.strftime('%Y-%m-%d %H:%M UTC') if r.created_at else 'N/A'}",
            styles["Normal"],
        ))
        if r.category_counts:
            cats = ", ".join(f"{k}: {v}" for k, v in r.category_counts.items())
            elements.append(Paragraph(f"<b>Detected Categories:</b> {cats}", styles["Normal"]))
        if r.modality == "text" and isinstance(r.result_payload, dict):
            summary = r.result_payload.get("summary", "")
            if summary:
                elements.append(Paragraph(f"<b>NLP Summary:</b> {summary}", styles["Normal"]))
        elements.append(Spacer(1, 8))

    doc.build(elements)
    return buffer.getvalue()
