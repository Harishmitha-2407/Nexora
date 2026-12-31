from django.db import transaction
from django.utils import timezone
from apps.applications.models import Application
from apps.applications.services import transition_application_status
from apps.applications.state_machine import validate_application_transition
from apps.audit.services import log_audit_event
from apps.common.exceptions import InvalidStateTransitionError
from apps.companies.models import CompanySettings
from apps.offers.models import Offer
from apps.offers.pdf_generator import generate_offer_letter_pdf


@transaction.atomic
def submit_offer_for_approval(offer: Offer, actor) -> Offer:
    if offer.status != Offer.StatusChoices.DRAFT:
        raise InvalidStateTransitionError("Only draft offers can be submitted for approval.")
    offer.status = Offer.StatusChoices.PENDING_APPROVAL
    offer.save(update_fields=["status", "updated_at"])
    log_audit_event(
        action="OFFER_SUBMITTED_FOR_APPROVAL",
        module="offers",
        record_id=offer.id,
        user=actor,
        company_id=offer.application.job.company_id,
    )
    return offer


@transaction.atomic
def approve_offer(offer: Offer, actor) -> Offer:
    if offer.status not in {Offer.StatusChoices.DRAFT, Offer.StatusChoices.PENDING_APPROVAL}:
        raise InvalidStateTransitionError("Offer is not awaiting approval.")
    offer.status = Offer.StatusChoices.APPROVED
    offer.approved_by = actor
    offer.approved_at = timezone.now()
    offer.offer_pdf_path = generate_offer_letter_pdf(offer)
    offer.save(
        update_fields=["status", "approved_by", "approved_at", "offer_pdf_path", "updated_at"]
    )
    log_audit_event(
        action="OFFER_APPROVED",
        module="offers",
        record_id=offer.id,
        user=actor,
        company_id=offer.application.job.company_id,
    )
    return offer


@transaction.atomic
def send_offer(offer: Offer, actor) -> Offer:
    company = offer.application.job.company
    settings_obj, _ = CompanySettings.objects.get_or_create(company=company)
    if settings_obj.require_offer_approval and offer.status != Offer.StatusChoices.APPROVED:
        raise InvalidStateTransitionError(
            "Offer must be approved before it can be sent to the candidate."
        )
    if not settings_obj.require_offer_approval and offer.status not in {
        Offer.StatusChoices.DRAFT,
        Offer.StatusChoices.APPROVED,
    }:
        raise InvalidStateTransitionError("Offer cannot be sent from its current state.")

    if not offer.offer_pdf_path:
        offer.offer_pdf_path = generate_offer_letter_pdf(offer)

    offer.status = Offer.StatusChoices.SENT
    offer.sent_at = timezone.now()
    offer.save(update_fields=["status", "sent_at", "offer_pdf_path", "updated_at"])

    app = offer.application
    if validate_application_transition(app.status, Application.StatusChoices.OFFER_SENT):
        transition_application_status(
            application_id=app.id,
            target_status=Application.StatusChoices.OFFER_SENT,
            actor=actor,
            comment="Employment offer sent to candidate.",
        )

    log_audit_event(
        action="OFFER_SENT",
        module="offers",
        record_id=offer.id,
        user=actor,
        company_id=company.id,
    )
    from apps.notifications.services import notify_offer_sent

    transaction.on_commit(lambda: notify_offer_sent(str(offer.id)))
    return offer


@transaction.atomic
def respond_to_offer(offer: Offer, accepted: bool, actor, note: str = "") -> Offer:
    if offer.status != Offer.StatusChoices.SENT:
        raise InvalidStateTransitionError("Only sent offers can be accepted or rejected.")
    if offer.expiry_date < timezone.localdate():
        offer.status = Offer.StatusChoices.EXPIRED
        offer.save(update_fields=["status", "updated_at"])
        raise InvalidStateTransitionError("This offer has expired.")

    offer.status = Offer.StatusChoices.ACCEPTED if accepted else Offer.StatusChoices.REJECTED
    offer.responded_at = timezone.now()
    offer.candidate_response_note = note
    offer.save(update_fields=["status", "responded_at", "candidate_response_note", "updated_at"])

    app = offer.application
    if accepted and validate_application_transition(app.status, Application.StatusChoices.HIRED):
        transition_application_status(
            application_id=app.id,
            target_status=Application.StatusChoices.HIRED,
            actor=actor,
            comment="Candidate accepted the employment offer.",
        )

    log_audit_event(
        action="OFFER_ACCEPTED" if accepted else "OFFER_REJECTED",
        module="offers",
        record_id=offer.id,
        user=actor,
        company_id=app.job.company_id,
    )
    return offer


@transaction.atomic
def withdraw_offer(offer: Offer, actor) -> Offer:
    if offer.status in {Offer.StatusChoices.ACCEPTED, Offer.StatusChoices.WITHDRAWN}:
        raise InvalidStateTransitionError("Offer cannot be withdrawn in its current state.")
    offer.status = Offer.StatusChoices.WITHDRAWN
    offer.save(update_fields=["status", "updated_at"])
    log_audit_event(
        action="OFFER_WITHDRAWN",
        module="offers",
        record_id=offer.id,
        user=actor,
        company_id=offer.application.job.company_id,
    )
    return offer
