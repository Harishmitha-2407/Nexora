import mimetypes
from pathlib import Path
from django.db.models import Count, Q
from django.http import FileResponse, Http404
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.common.storage import get_private_file_path, save_private_file
from apps.networking.models import Follow, UserBlock
from apps.networking.views import get_connected_user_ids
from apps.notifications.models import Notification
from apps.notifications.services import create_in_app_notification
from apps.social.models import Bookmark, Hashtag, PollOption, PollVote, Post, PostMedia, Reaction
from apps.social.serializers import CommentSerializer, PostSerializer

IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".gif"}
VIDEO_EXTS = {".mp4", ".webm", ".mov"}
DOC_EXTS = {".pdf", ".doc", ".docx", ".ppt", ".pptx", ".xls", ".xlsx", ".txt", ".csv"}
ALLOWED_MEDIA_EXTS = IMAGE_EXTS | VIDEO_EXTS | DOC_EXTS
MAX_MEDIA_SIZE_BYTES = 25 * 1024 * 1024  # 25 MB


class PostViewSet(viewsets.ModelViewSet):
    serializer_class = PostSerializer
    permission_classes = [IsAuthenticated]
    search_fields = ["content", "author__full_name", "hashtags__name"]
    filterset_fields = ["post_type", "author"]

    def get_queryset(self):
        user = self.request.user
        blocked_ids = set(
            UserBlock.objects.filter(Q(blocker=user) | Q(blocked=user)).values_list("blocked_id", flat=True)
        )
        conn_ids = get_connected_user_ids(user)
        return (
            Post.objects.select_related(
                "author",
                "author__candidate_profile",
                "job",
                "job__company",
                "project",
                "shared_from",
                "shared_from__author",
            )
            .prefetch_related(
                "author__company_memberships__company",
                "hashtags",
                "poll_options__votes",
                "reactions",
                "comments",
                "bookmarks",
                "media",
                "reshares",
            )
            .exclude(author_id__in=blocked_ids)
            .filter(
                Q(visibility=Post.VisibilityChoices.PUBLIC)
                | Q(author=user)
                | Q(author_id__in=conn_ids)
            )
            .distinct()
        )

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)

    def perform_destroy(self, instance):
        if instance.author_id != self.request.user.id and not self.request.user.is_super_admin():
            from rest_framework.exceptions import PermissionDenied

            raise PermissionDenied("You can only delete your own posts.")
        instance.soft_delete()

    @action(detail=False, methods=["get"])
    def feed(self, request):
        """Personalized feed shared across recruiters & candidates, ordered by recency & relevance."""
        user = request.user
        conn_ids = get_connected_user_ids(user)
        followed_ids = set(
            Follow.objects.filter(follower=user, following_user__isnull=False).values_list(
                "following_user_id", flat=True
            )
        )
        priority_authors = conn_ids | followed_ids | {user.id}

        hashtag = request.query_params.get("hashtag")
        author_id = request.query_params.get("author")
        post_type = request.query_params.get("post_type")
        exclude_self = str(request.query_params.get("exclude_self", "")).lower() in {"1", "true", "yes"}

        qs = self.get_queryset()
        if exclude_self:
            qs = qs.exclude(author=user)
        if hashtag:
            qs = qs.filter(hashtags__name__iexact=hashtag.lstrip("#"))
        if author_id:
            qs = qs.filter(author_id=author_id)
        if post_type:
            qs = qs.filter(post_type=post_type)

        posts = list(qs[:80])
        posts.sort(
            key=lambda p: (
                p.created_at.timestamp(),
                1 if p.author_id in priority_authors else 0,
                p.reactions.count() + p.comments.count() * 2,
            ),
            reverse=True,
        )
        page = self.paginate_queryset(posts)
        if page is not None:
            return self.get_paginated_response(
                PostSerializer(page, many=True, context={"request": request}).data
            )
        return Response(PostSerializer(posts, many=True, context={"request": request}).data)

    @action(detail=True, methods=["post"])
    def react(self, request, pk=None):
        post = self.get_object()
        kind = request.data.get("kind", Reaction.KindChoices.LIKE)
        if kind not in Reaction.KindChoices.values:
            return Response({"kind": ["Invalid reaction kind."]}, status=400)
        existing = Reaction.objects.filter(post=post, user=request.user).first()
        if existing and existing.kind == kind:
            existing.delete()
            return Response({"reacted": False, "kind": None})
        Reaction.objects.update_or_create(post=post, user=request.user, defaults={"kind": kind})
        if post.author_id != request.user.id:
            create_in_app_notification(
                user=post.author,
                category=Notification.CategoryChoices.SYSTEM,
                title=f"{request.user.full_name} reacted to your post",
                message=f"Reacted ({kind}) on your post.",
                related_model="Post",
                related_id=str(post.id),
            )
        return Response({"reacted": True, "kind": kind})

    @action(detail=True, methods=["get", "post"])
    def comments(self, request, pk=None):
        post = self.get_object()
        if request.method == "GET":
            return Response(CommentSerializer(post.comments.select_related("author"), many=True).data)
        ser = CommentSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        c = ser.save(post=post, author=request.user)
        if post.author_id != request.user.id:
            create_in_app_notification(
                user=post.author,
                category=Notification.CategoryChoices.SYSTEM,
                title=f"New comment from {request.user.full_name}",
                message=c.content[:120],
                related_model="Post",
                related_id=str(post.id),
            )
        return Response(CommentSerializer(c).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def repost(self, request, pk=None):
        source = self.get_object()
        note = (request.data.get("content") or f"Reposted from {source.author.full_name}").strip()
        new_post = Post.objects.create(
            author=request.user,
            post_type=Post.PostTypeChoices.TEXT,
            content=note,
            visibility=Post.VisibilityChoices.PUBLIC,
            shared_from=source,
        )
        return Response(
            PostSerializer(new_post, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"])
    def bookmark(self, request, pk=None):
        post = self.get_object()
        existing = Bookmark.objects.filter(post=post, user=request.user).first()
        if existing:
            existing.delete()
            return Response({"bookmarked": False})
        Bookmark.objects.create(post=post, user=request.user)
        return Response({"bookmarked": True})

    @action(detail=True, methods=["post"], url_path="vote-poll")
    def vote_poll(self, request, pk=None):
        post = self.get_object()
        option_id = request.data.get("option_id")
        option = PollOption.objects.filter(id=option_id, post=post).first()
        if not option:
            return Response({"option_id": ["Poll option not found."]}, status=404)
        PollVote.objects.filter(option__post=post, user=request.user).delete()
        PollVote.objects.create(option=option, user=request.user)
        return Response(PostSerializer(post, context={"request": request}).data)

    @action(detail=True, methods=["post"], parser_classes=[MultiPartParser, FormParser])
    def upload_media(self, request, pk=None):
        post = self.get_object()
        if post.author_id != request.user.id:
            return Response(status=403)
        f = request.FILES.get("file")
        if not f:
            return Response({"file": ["File is required."]}, status=400)
        if f.size > MAX_MEDIA_SIZE_BYTES:
            return Response({"file": ["File exceeds 25 MB limit."]}, status=400)
        ext = Path(f.name).suffix.lower()
        if ext not in ALLOWED_MEDIA_EXTS:
            return Response(
                {
                    "file": [
                        "Unsupported file format. Allowed: images (PNG/JPG/WEBP/GIF), videos (MP4/WEBM/MOV), or documents (PDF/DOC/DOCX/PPT/PPTX/XLS/XLSX/TXT/CSV)."
                    ]
                },
                status=400,
            )

        media_type = PostMedia.MediaTypeChoices.DOCUMENT
        if ext in IMAGE_EXTS:
            media_type = PostMedia.MediaTypeChoices.IMAGE
        elif ext in VIDEO_EXTS:
            media_type = PostMedia.MediaTypeChoices.VIDEO

        rel = save_private_file(f, f"post_media/{post.id}", ext)
        pm = PostMedia.objects.create(
            post=post, media_type=media_type, file_path=rel, original_filename=f.name[:255]
        )
        if post.post_type == Post.PostTypeChoices.TEXT:
            post.post_type = media_type
            post.save(update_fields=["post_type", "updated_at"])

        return Response(
            {
                "id": str(pm.id),
                "media_type": pm.media_type,
                "filename": pm.original_filename,
                "url": f"/social/posts/{post.id}/media/{pm.id}/",
            },
            status=201,
        )

    @action(detail=True, methods=["get"], url_path=r"media/(?P<media_id>[^/.]+)")
    def stream_media(self, request, pk=None, media_id=None):
        post = self.get_object()
        pm = post.media.filter(id=media_id).first()
        if not pm:
            raise Http404("Media not found.")
        path = get_private_file_path(pm.file_path)
        if not path.exists():
            raise Http404("Media file missing.")
        content_type, _ = mimetypes.guess_type(pm.original_filename)
        resp = FileResponse(
            open(path, "rb"),
            content_type=content_type or "application/octet-stream",
        )
        disposition = "inline" if pm.media_type in {"IMAGE", "VIDEO"} or pm.original_filename.lower().endswith(".pdf") else "attachment"
        resp["Content-Disposition"] = f'{disposition}; filename="{pm.original_filename}"'
        return resp

    @action(detail=False, methods=["get"])
    def bookmarks(self, request):
        posts = Post.objects.filter(bookmarks__user=request.user)
        return Response(PostSerializer(posts, many=True, context={"request": request}).data)

    @action(detail=False, methods=["get"])
    def trending_hashtags(self, request):
        tags = Hashtag.objects.annotate(post_count=Count("posts")).order_by("-post_count")[:10]
        return Response([{"name": t.name, "count": t.post_count} for t in tags])
