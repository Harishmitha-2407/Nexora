from io import BytesIO
from reportlab.lib.pagesizes import LETTER
from reportlab.pdfgen import canvas
from apps.common.storage import save_private_bytes


def generate_offer_letter_pdf(offer) -> str:
    """Generate a formatted Offer Letter PDF and store it in private storage."""
    buffer = BytesIO()
    p = canvas.Canvas(buffer, pagesize=LETTER)
    width, height = LETTER

    company = offer.application.job.company
    candidate = offer.application.candidate
    job = offer.application.job

    y = height - 60
    p.setFont("Helvetica-Bold", 18)
    p.drawString(60, y, f"{company.name} — Official Employment Offer")
    y -= 30

    p.setFont("Helvetica", 11)
    lines = [
        f"Candidate: {candidate.full_name} ({candidate.email})",
        f"Position: {job.title}",
        f"Department: {job.department.name if job.department else 'General'}",
        f"Employment Type: {offer.get_employment_type_display()}",
        f"Compensation: {offer.currency} {offer.salary_amount:,.2f} per annum",
        f"Proposed Joining Date: {offer.joining_date.isoformat()}",
        f"Offer Valid Until: {offer.expiry_date.isoformat()}",
        "",
        "Terms & Conditions:",
    ]
    for line in lines:
        p.drawString(60, y, line)
        y -= 20

    terms = offer.terms_and_conditions or "Standard company employment terms and background verification apply."
    for paragraph in terms.splitlines():
        p.drawString(60, y, paragraph[:95])
        y -= 16
        if y < 80:
            p.showPage()
            y = height - 60

    y -= 20
    p.drawString(60, max(y, 60), f"Authorized By: {offer.approved_by.full_name if offer.approved_by else 'Hiring Team'}")
    p.save()

    pdf_bytes = buffer.getvalue()
    buffer.close()
    return save_private_bytes(pdf_bytes, f"offers/{company.id}", f"offer-{offer.id}.pdf")
