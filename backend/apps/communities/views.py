from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from apps.accounts.models import MEMBER_ROLES
from apps.accounts.permissions import IsRecruiterOrAbove, get_user_company
from apps.communities.models import CareerEvent, EventRegistration, Group, GroupMember, GroupPost
from apps.communities.serializers import CareerEventSerializer, GroupPostSerializer, GroupSerializer


class GroupViewSet(viewsets.ModelViewSet):
    serializer_class = GroupSerializer
    permission_classes = [IsAuthenticated]
    search_fields = ["name", "description", "category"]
    filterset_fields = ["category", "is_private"]
    queryset = Group.objects.prefetch_related("members").all()

    def perform_create(self, serializer):
        group = serializer.save(created_by=self.request.user)
        GroupMember.objects.create(
            group=group, user=self.request.user, role=GroupMember.RoleChoices.ADMIN
        )

    @action(detail=True, methods=["post"])
    def join(self, request, pk=None):
        group = self.get_object()
        GroupMember.objects.get_or_create(group=group, user=request.user)
        return Response({"joined": True})

    @action(detail=True, methods=["post"])
    def leave(self, request, pk=None):
        group = self.get_object()
        GroupMember.objects.filter(group=group, user=request.user).delete()
        return Response({"joined": False})

    @action(detail=True, methods=["get", "post"])
    def posts(self, request, pk=None):
        group = self.get_object()
        if request.method == "GET":
            qs = group.posts.select_related("author").all()
            return Response(GroupPostSerializer(qs, many=True).data)
        if not group.members.filter(user=request.user).exists():
            return Response({"detail": "Join this community before posting."}, status=403)
        ser = GroupPostSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        post = ser.save(group=group, author=request.user)
        return Response(GroupPostSerializer(post).data, status=status.HTTP_201_CREATED)


class CareerEventViewSet(viewsets.ModelViewSet):
    serializer_class = CareerEventSerializer
    search_fields = ["title", "description", "location"]
    filterset_fields = ["event_type"]
    queryset = CareerEvent.objects.select_related("host", "company").prefetch_related("registrations__user").all()

    def get_permissions(self):
        if self.action in {"create", "update", "partial_update", "destroy", "attendees"}:
            return [IsRecruiterOrAbove()]
        return [IsAuthenticated()]

    def _can_manage_event(self, user, event: CareerEvent) -> bool:
        if user.is_super_admin():
            return True
        if event.host_id == user.id:
            return True
        company = get_user_company(user)
        return bool(company and event.company_id == company.id)

    def perform_create(self, serializer):
        serializer.save(host=self.request.user, company=get_user_company(self.request.user))

    def update(self, request, *args, **kwargs):
        event = self.get_object()
        if not self._can_manage_event(request.user, event):
            return Response({"detail": "You can only edit events created by your organization."}, status=403)
        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        event = self.get_object()
        if not self._can_manage_event(request.user, event):
            return Response({"detail": "You can only remove events created by your organization."}, status=403)
        event.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["get"])
    def attendees(self, request, pk=None):
        event = self.get_object()
        if not self._can_manage_event(request.user, event):
            return Response({"detail": "Only organizing admins/recruiters can view event applicants."}, status=403)
        regs = event.registrations.select_related("user").filter(
            status__in=[EventRegistration.StatusChoices.REGISTERED, EventRegistration.StatusChoices.ATTENDED]
        ).order_by("-created_at")
        return Response(
            [
                {
                    "id": str(r.id),
                    "user_id": str(r.user_id),
                    "full_name": r.user.full_name,
                    "email": r.user.email,
                    "role_code": r.user.role_code,
                    "status": r.status,
                    "registered_at": r.created_at.isoformat(),
                }
                for r in regs
            ]
        )

    @action(detail=True, methods=["post"])
    def register(self, request, pk=None):
        if request.user.role_code not in MEMBER_ROLES:
            return Response(
                {"detail": "Only students, candidates, and members can apply for career events."},
                status=status.HTTP_403_FORBIDDEN,
            )
        event = self.get_object()
        if event.max_attendees and event.registrations.filter(
            status=EventRegistration.StatusChoices.REGISTERED
        ).count() >= event.max_attendees:
            return Response({"detail": "Event is at maximum capacity."}, status=400)
        EventRegistration.objects.update_or_create(
            event=event,
            user=request.user,
            defaults={"status": EventRegistration.StatusChoices.REGISTERED},
        )
        return Response({"registered": True})

    @action(detail=True, methods=["post"])
    def unregister(self, request, pk=None):
        if request.user.role_code not in MEMBER_ROLES:
            return Response(
                {"detail": "Only students, candidates, and members can withdraw from career events."},
                status=status.HTTP_403_FORBIDDEN,
            )
        event = self.get_object()
        EventRegistration.objects.filter(event=event, user=request.user).update(
            status=EventRegistration.StatusChoices.CANCELLED
        )
        return Response({"registered": False})
