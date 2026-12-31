import mimetypes
from django.db import transaction
from django.db.models import Q
from django.http import Http404, HttpResponse
from rest_framework import viewsets
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.candidates.models import (
    CandidateProfile,
    Certification,
    Education,
    Experience,
    Project,
)
from apps.candidates.serializers import (
    CandidateProfileSerializer,
    CertificationSerializer,
    EducationSerializer,
    ExperienceSerializer,
    ProjectSerializer,
)
from apps.common.storage import delete_private_file, get_private_file_path, save_private_file
from apps.common.validators import validate_image_file
from apps.networking.models import Connection
from apps.profiles.models import ProfilePrivacySetting, ProfileView
from apps.profiles.services import compute_career_readiness
from apps.profiles.serializers import ProfilePrivacySettingSerializer, ProfileViewSerializer


def _serve_image_bytes(path) -> HttpResponse:
    mime, _ = mimetypes.guess_type(str(path))
    return HttpResponse(path.read_bytes(), content_type=mime or "image/png")


def _can_view_user_profile(viewer, owner) -> bool:
    if viewer.id == owner.id:
        return True
    privacy, _ = ProfilePrivacySetting.objects.get_or_create(user=owner)
    if privacy.profile_visibility == ProfilePrivacySetting.VisibilityChoices.PRIVATE:
        return False
    if privacy.profile_visibility == ProfilePrivacySetting.VisibilityChoices.CONNECTIONS:
        return Connection.objects.filter(
            status=Connection.StatusChoices.ACCEPTED
        ).filter(Q(requester=viewer, receiver=owner) | Q(requester=owner, receiver=viewer)).exists()
    return True


class CareerReadinessView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(compute_career_readiness(request.user))


class ProfilePrivacyView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        obj, _ = ProfilePrivacySetting.objects.get_or_create(user=request.user)
        return Response(ProfilePrivacySettingSerializer(obj).data)

    def patch(self, request):
        obj, _ = ProfilePrivacySetting.objects.get_or_create(user=request.user)
        ser = ProfilePrivacySettingSerializer(obj, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        profile = CandidateProfile.objects.filter(user=request.user).first()
        if profile:
            from apps.smartmatch.tasks import recompute_candidate_smartmatches_task

            cand_id = str(profile.id)
            transaction.on_commit(lambda: recompute_candidate_smartmatches_task.delay(cand_id, notify=False))
        return Response(ser.data)


class ProfileViewsHistoryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        privacy, _ = ProfilePrivacySetting.objects.get_or_create(user=request.user)
        if not privacy.track_profile_views:
            return Response([])
        views = ProfileView.objects.select_related("viewer").filter(profile_owner=request.user)[:30]
        return Response(ProfileViewSerializer(views, many=True).data)


class PublicMemberPassportView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, user_id):
        target = User.objects.filter(id=user_id, is_active=True).first()
        if not target:
            return Response({"detail": "Member not found."}, status=404)

        privacy, _ = ProfilePrivacySetting.objects.get_or_create(user=target)
        is_self = target.id == request.user.id
        is_connected = Connection.objects.filter(
            status=Connection.StatusChoices.ACCEPTED
        ).filter(
            Q(requester=request.user, receiver=target) | Q(requester=target, receiver=request.user)
        ).exists()

        if not is_self:
            if privacy.profile_visibility == ProfilePrivacySetting.VisibilityChoices.PRIVATE:
                return Response({"detail": "This profile is private."}, status=403)
            if (
                privacy.profile_visibility == ProfilePrivacySetting.VisibilityChoices.CONNECTIONS
                and not is_connected
            ):
                return Response({"detail": "Visible to connections only."}, status=403)
            if privacy.track_profile_views:
                ProfileView.objects.create(profile_owner=target, viewer=request.user)

        profile, _ = CandidateProfile.objects.get_or_create(
            user=target, defaults={"full_name": target.full_name, "email": target.email}
        )
        data = CandidateProfileSerializer(profile).data
        if not is_self and not privacy.show_email:
            data["email"] = ""
            data["phone"] = ""
        data["role_code"] = target.role_code
        data["is_connected"] = is_connected
        data["career_readiness"] = compute_career_readiness(target) if is_self else None
        return Response(data)


class ProfileBrandingView(APIView):
    """Save Career Passport photo frame, creative status tagline, open_to_work, or student flags for any role."""

    permission_classes = [IsAuthenticated]
    parser_classes = [JSONParser]

    def patch(self, request):
        profile, _ = CandidateProfile.objects.get_or_create(
            user=request.user,
            defaults={
                "full_name": request.user.full_name,
                "email": request.user.email,
                "phone": request.user.phone,
            },
        )
        allowed = {"profile_frame", "profile_tagline", "open_to_work", "is_fresher", "headline"}
        payload = {k: v for k, v in request.data.items() if k in allowed}
        ser = CandidateProfileSerializer(profile, data=payload, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(ser.data)


class ProfilePhotoStudioView(APIView):
    """Upload or download custom cropped/filtered portrait photo for any authenticated role."""

    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        profile, _ = CandidateProfile.objects.get_or_create(
            user=request.user,
            defaults={
                "full_name": request.user.full_name,
                "email": request.user.email,
                "phone": request.user.phone,
            },
        )
        photo = request.FILES.get("photo")
        ext = validate_image_file(photo)
        old_path = profile.photo_path
        profile.photo_path = save_private_file(photo, f"candidate_photos/{profile.id}", ext)
        profile.save(update_fields=["photo_path", "updated_at"])
        if old_path:
            delete_private_file(old_path)
        return Response({"has_photo": True})

    def get(self, request):
        profile = CandidateProfile.objects.filter(user=request.user).first()
        if not profile or not profile.photo_path:
            raise Http404("Profile photo not found.")
        path = get_private_file_path(profile.photo_path)
        if not path.exists():
            raise Http404("Photo missing.")
        return _serve_image_bytes(path)


class ProfileSelfPassportView(APIView):
    """Allow any signed-in member/recruiter to update their Career Passport sections in-place."""

    permission_classes = [IsAuthenticated]
    parser_classes = [JSONParser]

    def patch(self, request):
        profile, _ = CandidateProfile.objects.get_or_create(
            user=request.user,
            defaults={
                "full_name": request.user.full_name,
                "email": request.user.email,
                "phone": request.user.phone,
            },
        )
        serializer = CandidateProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        if "full_name" in serializer.validated_data and serializer.validated_data["full_name"] != request.user.full_name:
            request.user.full_name = serializer.validated_data["full_name"]
            request.user.save(update_fields=["full_name", "updated_at"])
        from apps.smartmatch.tasks import enqueue_candidate_smartmatch

        cand_id = str(profile.id)
        transaction.on_commit(lambda: enqueue_candidate_smartmatch(cand_id, notify=True))
        return Response(serializer.data)


class _BasePassportSubItemViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return self.model_class.objects.filter(candidate__user=self.request.user)

    def perform_create(self, serializer):
        profile, _ = CandidateProfile.objects.get_or_create(
            user=self.request.user,
            defaults={
                "full_name": self.request.user.full_name,
                "email": self.request.user.email,
                "phone": self.request.user.phone,
            },
        )
        serializer.save(candidate=profile)
        from apps.smartmatch.tasks import enqueue_candidate_smartmatch

        cand_id = str(profile.id)
        transaction.on_commit(lambda: enqueue_candidate_smartmatch(cand_id, notify=True))

    def perform_update(self, serializer):
        instance = serializer.save()
        from apps.smartmatch.tasks import enqueue_candidate_smartmatch

        cand_id = str(instance.candidate_id)
        transaction.on_commit(lambda: enqueue_candidate_smartmatch(cand_id, notify=True))

    def perform_destroy(self, instance):
        cand_id = str(instance.candidate_id)
        instance.delete()
        from apps.smartmatch.tasks import enqueue_candidate_smartmatch

        transaction.on_commit(lambda: enqueue_candidate_smartmatch(cand_id, notify=False))


class PassportEducationViewSet(_BasePassportSubItemViewSet):
    model_class = Education
    serializer_class = EducationSerializer


class PassportExperienceViewSet(_BasePassportSubItemViewSet):
    model_class = Experience
    serializer_class = ExperienceSerializer


class PassportCertificationViewSet(_BasePassportSubItemViewSet):
    model_class = Certification
    serializer_class = CertificationSerializer


class PassportProjectViewSet(_BasePassportSubItemViewSet):
    model_class = Project
    serializer_class = ProjectSerializer


class ProfileCoverStudioView(APIView):
    """Upload or download custom Career Passport banner image for any authenticated role."""

    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        profile, _ = CandidateProfile.objects.get_or_create(
            user=request.user,
            defaults={
                "full_name": request.user.full_name,
                "email": request.user.email,
                "phone": request.user.phone,
            },
        )
        cover = request.FILES.get("cover")
        ext = validate_image_file(cover)
        old_path = profile.cover_image_path
        profile.cover_image_path = save_private_file(cover, f"candidate_covers/{profile.id}", ext)
        profile.save(update_fields=["cover_image_path", "updated_at"])
        if old_path:
            delete_private_file(old_path)
        return Response({"has_cover": True})

    def get(self, request):
        profile = CandidateProfile.objects.filter(user=request.user).first()
        if not profile or not profile.cover_image_path:
            raise Http404("Cover image not found.")
        path = get_private_file_path(profile.cover_image_path)
        if not path.exists():
            raise Http404("Cover missing.")
        return _serve_image_bytes(path)


class ProfileSelfPassportView(APIView):
    """Allow any signed-in member/recruiter to update their Career Passport sections in-place."""

    permission_classes = [IsAuthenticated]
    parser_classes = [JSONParser]

    def patch(self, request):
        profile, _ = CandidateProfile.objects.get_or_create(
            user=request.user,
            defaults={
                "full_name": request.user.full_name,
                "email": request.user.email,
                "phone": request.user.phone,
            },
        )
        serializer = CandidateProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        if "full_name" in serializer.validated_data and serializer.validated_data["full_name"] != request.user.full_name:
            request.user.full_name = serializer.validated_data["full_name"]
            request.user.save(update_fields=["full_name", "updated_at"])
        from apps.smartmatch.tasks import enqueue_candidate_smartmatch

        cand_id = str(profile.id)
        transaction.on_commit(lambda: enqueue_candidate_smartmatch(cand_id, notify=True))
        return Response(serializer.data)


class _BasePassportSubItemViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return self.model_class.objects.filter(candidate__user=self.request.user)

    def perform_create(self, serializer):
        profile, _ = CandidateProfile.objects.get_or_create(
            user=self.request.user,
            defaults={
                "full_name": self.request.user.full_name,
                "email": self.request.user.email,
                "phone": self.request.user.phone,
            },
        )
        serializer.save(candidate=profile)
        from apps.smartmatch.tasks import enqueue_candidate_smartmatch

        cand_id = str(profile.id)
        transaction.on_commit(lambda: enqueue_candidate_smartmatch(cand_id, notify=True))

    def perform_update(self, serializer):
        instance = serializer.save()
        from apps.smartmatch.tasks import enqueue_candidate_smartmatch

        cand_id = str(instance.candidate_id)
        transaction.on_commit(lambda: enqueue_candidate_smartmatch(cand_id, notify=True))

    def perform_destroy(self, instance):
        cand_id = str(instance.candidate_id)
        instance.delete()
        from apps.smartmatch.tasks import enqueue_candidate_smartmatch

        transaction.on_commit(lambda: enqueue_candidate_smartmatch(cand_id, notify=False))


class PassportEducationViewSet(_BasePassportSubItemViewSet):
    model_class = Education
    serializer_class = EducationSerializer


class PassportExperienceViewSet(_BasePassportSubItemViewSet):
    model_class = Experience
    serializer_class = ExperienceSerializer


class PassportCertificationViewSet(_BasePassportSubItemViewSet):
    model_class = Certification
    serializer_class = CertificationSerializer


class PassportProjectViewSet(_BasePassportSubItemViewSet):
    model_class = Project
    serializer_class = ProjectSerializer


class PublicMemberPhotoView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, user_id):
        target = User.objects.filter(id=user_id, is_active=True).first()
        if not target or not _can_view_user_profile(request.user, target):
            raise Http404("Photo unavailable.")
        profile = CandidateProfile.objects.filter(user=target).first()
        if not profile or not profile.photo_path:
            raise Http404("Photo not found.")
        path = get_private_file_path(profile.photo_path)
        if not path.exists():
            raise Http404("Photo missing.")
        return _serve_image_bytes(path)


class ProfileSelfPassportView(APIView):
    """Allow any signed-in member/recruiter to update their Career Passport sections in-place."""

    permission_classes = [IsAuthenticated]
    parser_classes = [JSONParser]

    def patch(self, request):
        profile, _ = CandidateProfile.objects.get_or_create(
            user=request.user,
            defaults={
                "full_name": request.user.full_name,
                "email": request.user.email,
                "phone": request.user.phone,
            },
        )
        serializer = CandidateProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        if "full_name" in serializer.validated_data and serializer.validated_data["full_name"] != request.user.full_name:
            request.user.full_name = serializer.validated_data["full_name"]
            request.user.save(update_fields=["full_name", "updated_at"])
        from apps.smartmatch.tasks import enqueue_candidate_smartmatch

        cand_id = str(profile.id)
        transaction.on_commit(lambda: enqueue_candidate_smartmatch(cand_id, notify=True))
        return Response(serializer.data)


class _BasePassportSubItemViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return self.model_class.objects.filter(candidate__user=self.request.user)

    def perform_create(self, serializer):
        profile, _ = CandidateProfile.objects.get_or_create(
            user=self.request.user,
            defaults={
                "full_name": self.request.user.full_name,
                "email": self.request.user.email,
                "phone": self.request.user.phone,
            },
        )
        serializer.save(candidate=profile)
        from apps.smartmatch.tasks import enqueue_candidate_smartmatch

        cand_id = str(profile.id)
        transaction.on_commit(lambda: enqueue_candidate_smartmatch(cand_id, notify=True))

    def perform_update(self, serializer):
        instance = serializer.save()
        from apps.smartmatch.tasks import enqueue_candidate_smartmatch

        cand_id = str(instance.candidate_id)
        transaction.on_commit(lambda: enqueue_candidate_smartmatch(cand_id, notify=True))

    def perform_destroy(self, instance):
        cand_id = str(instance.candidate_id)
        instance.delete()
        from apps.smartmatch.tasks import enqueue_candidate_smartmatch

        transaction.on_commit(lambda: enqueue_candidate_smartmatch(cand_id, notify=False))


class PassportEducationViewSet(_BasePassportSubItemViewSet):
    model_class = Education
    serializer_class = EducationSerializer


class PassportExperienceViewSet(_BasePassportSubItemViewSet):
    model_class = Experience
    serializer_class = ExperienceSerializer


class PassportCertificationViewSet(_BasePassportSubItemViewSet):
    model_class = Certification
    serializer_class = CertificationSerializer


class PassportProjectViewSet(_BasePassportSubItemViewSet):
    model_class = Project
    serializer_class = ProjectSerializer


class PublicMemberCoverView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, user_id):
        target = User.objects.filter(id=user_id, is_active=True).first()
        if not target or not _can_view_user_profile(request.user, target):
            raise Http404("Cover unavailable.")
        profile = CandidateProfile.objects.filter(user=target).first()
        if not profile or not profile.cover_image_path:
            raise Http404("Cover not found.")
        path = get_private_file_path(profile.cover_image_path)
        if not path.exists():
            raise Http404("Cover missing.")
        return _serve_image_bytes(path)


class ProfileSelfPassportView(APIView):
    """Allow any signed-in member/recruiter to update their Career Passport sections in-place."""

    permission_classes = [IsAuthenticated]
    parser_classes = [JSONParser]

    def patch(self, request):
        profile, _ = CandidateProfile.objects.get_or_create(
            user=request.user,
            defaults={
                "full_name": request.user.full_name,
                "email": request.user.email,
                "phone": request.user.phone,
            },
        )
        serializer = CandidateProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        if "full_name" in serializer.validated_data and serializer.validated_data["full_name"] != request.user.full_name:
            request.user.full_name = serializer.validated_data["full_name"]
            request.user.save(update_fields=["full_name", "updated_at"])
        from apps.smartmatch.tasks import enqueue_candidate_smartmatch

        cand_id = str(profile.id)
        transaction.on_commit(lambda: enqueue_candidate_smartmatch(cand_id, notify=True))
        return Response(serializer.data)


class _BasePassportSubItemViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return self.model_class.objects.filter(candidate__user=self.request.user)

    def perform_create(self, serializer):
        profile, _ = CandidateProfile.objects.get_or_create(
            user=self.request.user,
            defaults={
                "full_name": self.request.user.full_name,
                "email": self.request.user.email,
                "phone": self.request.user.phone,
            },
        )
        serializer.save(candidate=profile)
        from apps.smartmatch.tasks import enqueue_candidate_smartmatch

        cand_id = str(profile.id)
        transaction.on_commit(lambda: enqueue_candidate_smartmatch(cand_id, notify=True))

    def perform_update(self, serializer):
        instance = serializer.save()
        from apps.smartmatch.tasks import enqueue_candidate_smartmatch

        cand_id = str(instance.candidate_id)
        transaction.on_commit(lambda: enqueue_candidate_smartmatch(cand_id, notify=True))

    def perform_destroy(self, instance):
        cand_id = str(instance.candidate_id)
        instance.delete()
        from apps.smartmatch.tasks import enqueue_candidate_smartmatch

        transaction.on_commit(lambda: enqueue_candidate_smartmatch(cand_id, notify=False))


class PassportEducationViewSet(_BasePassportSubItemViewSet):
    model_class = Education
    serializer_class = EducationSerializer


class PassportExperienceViewSet(_BasePassportSubItemViewSet):
    model_class = Experience
    serializer_class = ExperienceSerializer


class PassportCertificationViewSet(_BasePassportSubItemViewSet):
    model_class = Certification
    serializer_class = CertificationSerializer


class PassportProjectViewSet(_BasePassportSubItemViewSet):
    model_class = Project
    serializer_class = ProjectSerializer
