import csv
from io import BytesIO, StringIO
from openpyxl import Workbook
from reportlab.lib.pagesizes import LETTER
from reportlab.pdfgen import canvas


def export_analytics_csv(data: dict) -> bytes:
    buf = StringIO()
    writer = csv.writer(buf)
    writer.writerow(["Section", "Metric", "Value"])
    for k, v in data["kpis"].items():
        writer.writerow(["KPI", k, v])
    for k, v in data["rates"].items():
        writer.writerow(["Rate", k, v])
    for row in data["charts"]["job_wise_applications"]:
        writer.writerow(["Job", row["job_title"], f"apps={row['applications']}, hired={row['hired']}"])
    return buf.getvalue().encode("utf-8")


def export_analytics_xlsx(data: dict) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = "Recruitment KPIs"
    ws.append(["Metric", "Value"])
    for k, v in data["kpis"].items():
        ws.append([k, v])
    for k, v in data["rates"].items():
        ws.append([k, v])

    ws_jobs = wb.create_sheet("Job Breakdown")
    ws_jobs.append(["Job Title", "Applications", "Hired"])
    for row in data["charts"]["job_wise_applications"]:
        ws_jobs.append([row["job_title"], row["applications"], row["hired"]])

    ws_funnel = wb.create_sheet("Funnel")
    ws_funnel.append(["Stage", "Count"])
    for row in data["charts"]["recruitment_funnel"]:
        ws_funnel.append([row["stage"], row["count"]])

    out = BytesIO()
    wb.save(out)
    return out.getvalue()


def export_analytics_pdf(data: dict) -> bytes:
    buf = BytesIO()
    p = canvas.Canvas(buf, pagesize=LETTER)
    y = 740
    p.setFont("Helvetica-Bold", 16)
    p.drawString(50, y, "SmartATS Recruitment Analytics Report")
    y -= 28
    p.setFont("Helvetica", 11)
    for k, v in data["kpis"].items():
        p.drawString(50, y, f"{k.replace('_', ' ').title()}: {v}")
        y -= 18
    y -= 10
    for k, v in data["rates"].items():
        p.drawString(50, y, f"{k.replace('_', ' ').title()}: {v}")
        y -= 18
    p.save()
    return buf.getvalue()
