from django.http import FileResponse, Http404
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.accounts.models import MEMBER_ROLES, RoleChoices
from apps.accounts.permissions import IsCandidate, IsHiringTeamMember, IsRecruiterOrAbove, get_user_company
from apps.applications.models import Application
from apps.audit.services import log_audit_event
from apps.common.storage import get_private_file_path
from apps.offers.models import Offer
from apps.offers.serializers import OfferSerializer
from apps.offers.services import (
    approve_offer,
    respond_to_offer,
    send_offer,
    submit_offer_for_approval,
    withdraw_offer,
)


class OfferViewSet(viewsets.ModelViewSet):
    serializer_class = OfferSerializer
    filterset_fields = ["status", "joining_status", "application"]
    ordering_fields = ["created_at", "joining_date", "expiry_date"]

    def get_permissions(self):
        if self.action in {"create", "update", "partial_update", "submit_approval", "send", "withdraw", "mark_joined"}:
            return [IsRecruiterOrAbove()]
        if self.action == "approve":
            return [IsHiringTeamMember()]
        if self.action in {"accept", "reject"}:
            return [IsCandidate()]
        return [IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        base = Offer.objects.select_related(
            "application",
            "application__candidate",
            "application__job",
            "application__job__company",
            "approved_by",
        )
        if user.is_super_admin():
            return base
        if user.role_code in MEMBER_ROLES:
            return base.filter(
                application__candidate__user=user,
                status__in=[
                    Offer.StatusChoices.SENT,
                    Offer.StatusChoices.ACCEPTED,
                    Offer.StatusChoices.REJECTED,
                    Offer.StatusChoices.EXPIRED,
                    Offer.StatusChoices.WITHDRAWN,
                ],
            )
        if user.role_code == RoleChoices.INTERVIEWER:
            return Offer.objects.none()  # Salary & offer details restricted from interviewers
        company = get_user_company(user)
        if not company:
            return Offer.objects.none()
        return base.filter(application__job__company=company)

    def perform_create(self, serializer):
        company = get_user_company(self.request.user)
        app = serializer.validated_data["application"]
        if not self.request.user.is_super_admin() and app.job.company_id != company.id:
            from rest_framework.exceptions import PermissionDenied

            raise PermissionDenied("Application does not belong to your company.")
        offer = serializer.save(created_by=self.request.user)
        log_audit_event(
            action="OFFER_CREATED",
            module="offers",
            record_id=offer.id,
            user=self.request.user,
            company_id=app.job.company_id,
            new_values={"application_id": str(app.id), "currency": offer.currency},
        )

    @action(detail=True, methods=["post"], url_path="submit-approval")
    def submit_approval(self, request, pk=None):
        offer = submit_offer_for_approval(self.get_object(), request.user)
        return Response(OfferSerializer(offer).data)

    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        if request.user.role_code not in {
            RoleChoices.SUPER_ADMIN,
            RoleChoices.COMPANY_ADMIN,
            RoleChoices.HIRING_MANAGER,
        }:
            return Response(
                {"detail": "Only a Company Admin or Hiring Manager can approve offers."},
                status=403,
            )
        offer = approve_offer(self.get_object(), request.user)
        return Response(OfferSerializer(offer).data)

    @action(detail=True, methods=["post"])
    def send(self, request, pk=None):
        offer = send_offer(self.get_object(), request.user)
        return Response(OfferSerializer(offer).data)

    @action(detail=True, methods=["post"])
    def accept(self, request, pk=None):
        offer = self.get_object()
        if offer.application.candidate.user_id != request.user.id:
            return Response(status=403)
        updated = respond_to_offer(
            offer, accepted=True, actor=request.user, note=request.data.get("note", "")
        )
        return Response(OfferSerializer(updated).data)

    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        offer = self.get_object()
        if offer.application.candidate.user_id != request.user.id:
            return Response(status=403)
        updated = respond_to_offer(
            offer, accepted=False, actor=request.user, note=request.data.get("note", "")
        )
        return Response(OfferSerializer(updated).data)

    @action(detail=True, methods=["post"])
    def withdraw(self, request, pk=None):
        offer = withdraw_offer(self.get_object(), request.user)
        return Response(OfferSerializer(offer).data)

    @action(detail=True, methods=["post"], url_path="mark-joined")
    def mark_joined(self, request, pk=None):
        offer = self.get_object()
        joining_status = request.data.get("joining_status", Offer.JoiningStatusChoices.JOINED)
        if joining_status not in Offer.JoiningStatusChoices.values:
            return Response({"joining_status": ["Invalid joining status."]}, status=400)
        offer.joining_status = joining_status
        offer.save(update_fields=["joining_status", "updated_at"])
        return Response(OfferSerializer(offer).data)

    @action(detail=True, methods=["get"])
    def document(self, request, pk=None):
        offer = self.get_object()
        if not offer.offer_pdf_path:
            raise Http404("Offer document has not been generated yet.")
        path = get_private_file_path(offer.offer_pdf_path)
        if not path.exists():
            raise Http404("Offer PDF missing.")
        resp = FileResponse(open(path, "rb"), content_type="application/pdf")
        resp["Content-Disposition"] = f'attachment; filename="offer-{offer.id}.pdf"'
        return resp
