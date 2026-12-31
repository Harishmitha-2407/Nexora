from django.db.models import Q
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.candidates.models import CandidateProfile, CandidateSkill
from apps.companies.models import Company
from apps.networking.models import Connection, Follow, SkillEndorsement, UserBlock
from apps.networking.serializers import (
    ConnectionSerializer,
    FollowSerializer,
    SkillEndorsementSerializer,
    UserBlockSerializer,
)
from apps.notifications.models import Notification
from apps.notifications.services import create_in_app_notification


def get_connected_user_ids(user) -> set:
    conns = Connection.objects.filter(status=Connection.StatusChoices.ACCEPTED).filter(
        Q(requester=user) | Q(receiver=user)
    )
    ids = set()
    for c in conns:
        ids.add(c.receiver_id if c.requester_id == user.id else c.requester_id)
    return ids


class ConnectionViewSet(viewsets.ModelViewSet):
    serializer_class = ConnectionSerializer
    permission_classes = [IsAuthenticated]
    filterset_fields = ["status"]

    def get_queryset(self):
        return (
            Connection.objects.select_related("requester", "receiver")
            .filter(Q(requester=self.request.user) | Q(receiver=self.request.user))
            .distinct()
        )

    def create(self, request, *args, **kwargs):
        receiver_id = request.data.get("receiver")
        if str(receiver_id) == str(request.user.id):
            return Response({"receiver": ["You cannot connect with yourself."]}, status=400)
        receiver = User.objects.filter(id=receiver_id, is_active=True).first()
        if not receiver:
            return Response({"receiver": ["User not found."]}, status=404)
        if UserBlock.objects.filter(
            Q(blocker=receiver, blocked=request.user) | Q(blocker=request.user, blocked=receiver)
        ).exists():
            return Response({"detail": "Connection unavailable due to block settings."}, status=403)

        existing = Connection.objects.filter(
            Q(requester=request.user, receiver=receiver) | Q(requester=receiver, receiver=request.user)
        ).first()
        if existing:
            return Response(ConnectionSerializer(existing).data, status=200)

        conn = Connection.objects.create(
            requester=request.user,
            receiver=receiver,
            message=request.data.get("message", "")[:300],
        )
        create_in_app_notification(
            user=receiver,
            category=Notification.CategoryChoices.SYSTEM,
            title="New Connection Request",
            message=f"{request.user.full_name} sent you a connection request.",
            related_model="Connection",
            related_id=str(conn.id),
        )
        return Response(ConnectionSerializer(conn).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def accept(self, request, pk=None):
        conn = self.get_object()
        if conn.receiver_id != request.user.id:
            return Response(status=403)
        conn.status = Connection.StatusChoices.ACCEPTED
        conn.save(update_fields=["status", "updated_at"])
        create_in_app_notification(
            user=conn.requester,
            category=Notification.CategoryChoices.SYSTEM,
            title="Connection Accepted",
            message=f"{request.user.full_name} accepted your connection request.",
            related_model="Connection",
            related_id=str(conn.id),
        )
        return Response(ConnectionSerializer(conn).data)

    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        conn = self.get_object()
        if conn.receiver_id != request.user.id:
            return Response(status=403)
        conn.status = Connection.StatusChoices.REJECTED
        conn.save(update_fields=["status", "updated_at"])
        return Response(ConnectionSerializer(conn).data)


class ConnectionSuggestionsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        blocked_ids = set(
            UserBlock.objects.filter(Q(blocker=user) | Q(blocked=user)).values_list("blocked_id", flat=True)
        )
        existing_ids = {user.id} | blocked_ids
        for c in Connection.objects.filter(Q(requester=user) | Q(receiver=user)):
            existing_ids.add(c.requester_id)
            existing_ids.add(c.receiver_id)

        my_skills = set()
        if hasattr(user, "candidate_profile"):
            my_skills = set(user.candidate_profile.skills.values_list("canonical_name", flat=True))

        my_conns = get_connected_user_ids(user)
        candidates = User.objects.filter(is_active=True).exclude(id__in=existing_ids).distinct()[:40]

        results = []
        seen_ids = set()
        for u in candidates:
            if u.id in seen_ids:
                continue
            seen_ids.add(u.id)
            profile = CandidateProfile.objects.filter(user=u).first()
            their_skills = (
                set(profile.skills.values_list("canonical_name", flat=True)) if profile else set()
            )
            shared_skills = sorted(my_skills.intersection(their_skills))
            their_conns = get_connected_user_ids(u)
            mutual_count = len(my_conns.intersection(their_conns))
            results.append(
                {
                    "user_id": str(u.id),
                    "full_name": u.full_name,
                    "role_code": u.role_code,
                    "headline": profile.headline if profile else "",
                    "location": profile.location if profile else "",
                    "mutual_connections": mutual_count,
                    "shared_skills": shared_skills[:5],
                    "_score": mutual_count * 3 + len(shared_skills) * 2,
                }
            )
        results.sort(key=lambda r: r["_score"], reverse=True)
        for r in results:
            r.pop("_score", None)
        return Response(results[:15])


class FollowViewSet(viewsets.ModelViewSet):
    serializer_class = FollowSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ["get", "post", "delete", "head", "options"]

    def get_queryset(self):
        return Follow.objects.select_related("following_user", "following_company").filter(
            follower=self.request.user
        )

    def create(self, request, *args, **kwargs):
        user_id = request.data.get("following_user")
        company_id = request.data.get("following_company")
        if not user_id and not company_id:
            return Response({"detail": "Provide following_user or following_company."}, status=400)
        if user_id:
            target_user = User.objects.filter(id=user_id, is_active=True).first()
            if not target_user or target_user.id == request.user.id:
                return Response({"detail": "Invalid user target."}, status=400)
            obj, _ = Follow.objects.get_or_create(follower=request.user, following_user=target_user)
            return Response(FollowSerializer(obj).data, status=status.HTTP_201_CREATED)
        target_comp = Company.objects.filter(id=company_id, is_active=True).first()
        if not target_comp:
            return Response({"detail": "Company not found."}, status=404)
        obj, _ = Follow.objects.get_or_create(follower=request.user, following_company=target_comp)
        return Response(FollowSerializer(obj).data, status=status.HTTP_201_CREATED)


class SkillEndorsementView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        skill_id = request.data.get("skill_id")
        skill = CandidateSkill.objects.select_related("candidate__user").filter(id=skill_id).first()
        if not skill:
            return Response({"skill_id": ["Skill not found."]}, status=404)
        if skill.candidate.user_id == request.user.id:
            return Response({"detail": "You cannot endorse your own skill."}, status=400)
        obj, _ = SkillEndorsement.objects.get_or_create(
            endorser=request.user,
            skill=skill,
            defaults={"note": request.data.get("note", "")[:255]},
        )
        return Response(SkillEndorsementSerializer(obj).data, status=status.HTTP_201_CREATED)


class UserBlockViewSet(viewsets.ModelViewSet):
    serializer_class = UserBlockSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ["get", "post", "delete", "head", "options"]

    def get_queryset(self):
        return UserBlock.objects.select_related("blocked").filter(blocker=self.request.user)

    def create(self, request, *args, **kwargs):
        blocked_id = request.data.get("blocked")
        target = User.objects.filter(id=blocked_id).first()
        if not target or target.id == request.user.id:
            return Response({"blocked": ["Invalid user."]}, status=400)
        obj, _ = UserBlock.objects.get_or_create(
            blocker=request.user, blocked=target, defaults={"reason": request.data.get("reason", "")}
        )
        Connection.objects.filter(
            Q(requester=request.user, receiver=target) | Q(requester=target, receiver=request.user)
        ).delete()
        return Response(UserBlockSerializer(obj).data, status=status.HTTP_201_CREATED)
