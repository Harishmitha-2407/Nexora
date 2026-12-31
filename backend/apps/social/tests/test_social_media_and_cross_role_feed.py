from django.core.files.uploadedfile import SimpleUploadedFile
import pytest
from rest_framework.test import APIClient
from apps.accounts.models import Role, RoleChoices, User


def _user(email: str, role_code: str, full_name: str) -> User:
    Role.objects.get_or_create(code=role_code, defaults={"name": role_code})
    u = User.objects.create_user(email=email, password="StrongPassword123!", full_name=full_name)
    u.role_code = role_code
    u.is_verified = True
    u.save()
    return u


@pytest.mark.django_db
def test_social_media_uploads_stream_repost_and_cross_role_visibility():
    cand = _user("cand_social@nexora.local", RoleChoices.CANDIDATE, "Priya Candidate")
    recruiter = _user("rec_social@nexora.local", RoleChoices.RECRUITER, "Karan Recruiter")

    cand_client = APIClient()
    cand_client.force_authenticate(user=cand)

    # Candidate creates a post and uploads image, video, and document attachments
    for filename, ctype, content, expected_type in [
        ("architecture.png", "image/png", b"\x89PNG\r\n\x1a\nfakeimg", "IMAGE"),
        ("demo.mp4", "video/mp4", b"\x00\x00\x00\x18ftypmp42fakevid", "VIDEO"),
        ("portfolio.pdf", "application/pdf", b"%PDF-1.4\nfakedoc", "DOCUMENT"),
    ]:
        p = cand_client.post(
            "/api/v1/social/posts/",
            {"post_type": "TEXT", "content": f"Sharing {filename} #NEXORA", "visibility": "PUBLIC"},
            format="json",
        )
        assert p.status_code == 201
        post_id = p.data["id"]

        up = cand_client.post(
            f"/api/v1/social/posts/{post_id}/upload_media/",
            {"file": SimpleUploadedFile(filename, content, content_type=ctype)},
            format="multipart",
        )
        assert up.status_code == 201
        assert up.data["media_type"] == expected_type
        media_id = up.data["id"]

        # Recruiter can see Candidate's post in feed and stream the media
        rec_client = APIClient()
        rec_client.force_authenticate(user=recruiter)
        feed = rec_client.get("/api/v1/social/posts/feed/")
        assert feed.status_code == 200
        ids = [str(item["id"]) for item in feed.data["results"]]
        assert str(post_id) in ids

        stream = rec_client.get(f"/api/v1/social/posts/{post_id}/media/{media_id}/")
        assert stream.status_code == 200

    # Recruiter posts a hiring update & reposts candidate update; candidate sees both + author filter works
    rec_client = APIClient()
    rec_client.force_authenticate(user=recruiter)
    rpost = rec_client.post(
        "/api/v1/social/posts/",
        {"post_type": "TEXT", "content": "We are hiring Django & React engineers! #Hiring", "visibility": "PUBLIC"},
        format="json",
    )
    assert rpost.status_code == 201

    cand_feed = cand_client.get("/api/v1/social/posts/feed/")
    assert any(str(item["id"]) == str(rpost.data["id"]) for item in cand_feed.data["results"])

    others_only = cand_client.get("/api/v1/social/posts/feed/?exclude_self=true")
    assert others_only.status_code == 200
    assert all(str(item["author"]) != str(cand.id) for item in others_only.data["results"])
    assert any(str(item["id"]) == str(rpost.data["id"]) for item in others_only.data["results"])

    author_filtered = cand_client.get(f"/api/v1/social/posts/feed/?author={cand.id}")
    assert len(author_filtered.data["results"]) == 3

    repost = rec_client.post(
        f"/api/v1/social/posts/{rpost.data['id']}/repost/",
        {"content": "Boosted this hiring call!"},
        format="json",
    )
    assert repost.status_code == 201
    assert repost.data["shared_from_detail"] is not None
