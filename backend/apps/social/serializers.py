import re
from django.db import transaction
from rest_framework import serializers
from apps.social.models import Comment, Hashtag, PollOption, Post

HASHTAG_RE = re.compile(r"#([A-Za-z0-9_]{2,50})")


class PollOptionSerializer(serializers.ModelSerializer):
    votes_count = serializers.IntegerField(source="votes.count", read_only=True)

    class Meta:
        model = PollOption
        fields = ["id", "text", "votes_count"]


class CommentSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source="author.full_name", read_only=True)
    author_role = serializers.CharField(source="author.role_code", read_only=True)

    class Meta:
        model = Comment
        fields = [
            "id",
            "post",
            "author",
            "author_name",
            "author_role",
            "parent",
            "content",
            "created_at",
        ]
        read_only_fields = ["id", "post", "author", "created_at"]


class PostSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source="author.full_name", read_only=True)
    author_role = serializers.CharField(source="author.role_code", read_only=True)
    author_headline = serializers.SerializerMethodField()
    hashtags_list = serializers.SerializerMethodField()
    poll_options = PollOptionSerializer(many=True, read_only=True)
    poll_option_texts = serializers.ListField(
        child=serializers.CharField(max_length=200), write_only=True, required=False
    )
    reactions_count = serializers.IntegerField(source="reactions.count", read_only=True)
    reactions_breakdown = serializers.SerializerMethodField()
    comments_count = serializers.IntegerField(source="comments.count", read_only=True)
    reshares_count = serializers.IntegerField(source="reshares.count", read_only=True)
    my_reaction = serializers.SerializerMethodField()
    is_bookmarked = serializers.SerializerMethodField()
    media_items = serializers.SerializerMethodField()
    job_title = serializers.CharField(source="job.title", read_only=True, default="")
    job_slug = serializers.CharField(source="job.slug", read_only=True, default="")
    job_company_name = serializers.CharField(source="job.company.name", read_only=True, default="")
    project_title = serializers.CharField(source="project.title", read_only=True, default="")
    shared_from_detail = serializers.SerializerMethodField()

    class Meta:
        model = Post
        fields = [
            "id",
            "author",
            "author_name",
            "author_role",
            "author_headline",
            "post_type",
            "content",
            "project",
            "project_title",
            "job",
            "job_title",
            "job_slug",
            "job_company_name",
            "hashtags_list",
            "mentions",
            "visibility",
            "shared_from",
            "shared_from_detail",
            "poll_options",
            "poll_option_texts",
            "media_items",
            "reactions_count",
            "reactions_breakdown",
            "comments_count",
            "reshares_count",
            "my_reaction",
            "is_bookmarked",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "author", "created_at", "updated_at"]

    def get_author_headline(self, obj):
        profile = getattr(obj.author, "candidate_profile", None)
        if profile and profile.headline:
            return profile.headline
        membership = obj.author.company_memberships.select_related("company").filter(is_active=True).first()
        if membership:
            return f"{membership.job_title or obj.author.role_code.replace('_', ' ').title()} at {membership.company.name}"
        return obj.author.role_code.replace("_", " ").title()

    def get_hashtags_list(self, obj):
        return list(obj.hashtags.values_list("name", flat=True))

    def get_reactions_breakdown(self, obj):
        counts: dict[str, int] = {}
        for r in obj.reactions.all():
            counts[r.kind] = counts.get(r.kind, 0) + 1
        return counts

    def get_my_reaction(self, obj):
        req = self.context.get("request")
        if not req or not req.user.is_authenticated:
            return None
        r = obj.reactions.filter(user=req.user).first()
        return r.kind if r else None

    def get_is_bookmarked(self, obj) -> bool:
        req = self.context.get("request")
        if not req or not req.user.is_authenticated:
            return False
        return obj.bookmarks.filter(user=req.user).exists()

    def get_media_items(self, obj):
        return [
            {
                "id": str(m.id),
                "media_type": m.media_type,
                "filename": m.original_filename,
                "url": f"/social/posts/{obj.id}/media/{m.id}/",
            }
            for m in obj.media.all()
        ]

    def get_shared_from_detail(self, obj):
        if not obj.shared_from:
            return None
        src = obj.shared_from
        return {
            "id": str(src.id),
            "author_name": src.author.full_name,
            "author_role": src.author.role_code,
            "content": src.content[:320],
            "post_type": src.post_type,
            "created_at": src.created_at,
        }

    @transaction.atomic
    def create(self, validated_data):
        poll_texts = validated_data.pop("poll_option_texts", [])
        post = super().create(validated_data)
        for tag_str in HASHTAG_RE.findall(post.content or ""):
            tag_obj, _ = Hashtag.objects.get_or_create(name=tag_str.lower())
            post.hashtags.add(tag_obj)
        for opt in poll_texts[:6]:
            if opt.strip():
                PollOption.objects.create(post=post, text=opt.strip())
        return post
