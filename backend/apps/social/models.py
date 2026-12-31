from django.conf import settings
from django.db import models
from apps.candidates.models import Project
from apps.common.models import SoftDeleteModel, TimeStampedModel
from apps.jobs.models import Job


class Hashtag(TimeStampedModel):
    name = models.CharField(max_length=80, unique=True, db_index=True)

    def __str__(self):
        return f"#{self.name}"


class Post(SoftDeleteModel):
    class PostTypeChoices(models.TextChoices):
        TEXT = "TEXT", "Text Post"
        IMAGE = "IMAGE", "Image Post"
        VIDEO = "VIDEO", "Video Post"
        DOCUMENT = "DOCUMENT", "Document Post"
        PROJECT = "PROJECT", "Project Showcase"
        JOB_SHARE = "JOB_SHARE", "Job Announcement"
        POLL = "POLL", "Poll"

    class VisibilityChoices(models.TextChoices):
        PUBLIC = "PUBLIC", "Public"
        CONNECTIONS = "CONNECTIONS", "Connections Only"

    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="posts"
    )
    post_type = models.CharField(
        max_length=20, choices=PostTypeChoices.choices, default=PostTypeChoices.TEXT, db_index=True
    )
    content = models.TextField()
    project = models.ForeignKey(
        Project, on_delete=models.SET_NULL, null=True, blank=True, related_name="posts"
    )
    job = models.ForeignKey(
        Job, on_delete=models.SET_NULL, null=True, blank=True, related_name="posts"
    )
    hashtags = models.ManyToManyField(Hashtag, blank=True, related_name="posts")
    mentions = models.JSONField(default=list, blank=True)
    visibility = models.CharField(
        max_length=20, choices=VisibilityChoices.choices, default=VisibilityChoices.PUBLIC
    )
    shared_from = models.ForeignKey(
        "self", on_delete=models.SET_NULL, null=True, blank=True, related_name="reshares"
    )

    class Meta:
        ordering = ["-created_at"]


class PostMedia(TimeStampedModel):
    class MediaTypeChoices(models.TextChoices):
        IMAGE = "IMAGE", "Image"
        VIDEO = "VIDEO", "Video"
        DOCUMENT = "DOCUMENT", "Document"

    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name="media")
    media_type = models.CharField(max_length=16, choices=MediaTypeChoices.choices)
    file_path = models.CharField(max_length=512)
    original_filename = models.CharField(max_length=255)


class PollOption(TimeStampedModel):
    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name="poll_options")
    text = models.CharField(max_length=200)


class PollVote(TimeStampedModel):
    option = models.ForeignKey(PollOption, on_delete=models.CASCADE, related_name="votes")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="poll_votes"
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["option", "user"], name="uniq_poll_vote_option_user")
        ]


class Reaction(TimeStampedModel):
    class KindChoices(models.TextChoices):
        LIKE = "LIKE", "Like"
        CELEBRATE = "CELEBRATE", "Celebrate"
        SUPPORT = "SUPPORT", "Support"
        INSIGHTFUL = "INSIGHTFUL", "Insightful"
        LOVE = "LOVE", "Love"

    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name="reactions")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="post_reactions"
    )
    kind = models.CharField(max_length=16, choices=KindChoices.choices, default=KindChoices.LIKE)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["post", "user"], name="uniq_reaction_per_post_user")
        ]


class Comment(SoftDeleteModel):
    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name="comments")
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="post_comments"
    )
    parent = models.ForeignKey(
        "self", on_delete=models.CASCADE, null=True, blank=True, related_name="replies"
    )
    content = models.TextField()

    class Meta:
        ordering = ["created_at"]


class Bookmark(TimeStampedModel):
    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name="bookmarks")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="bookmarked_posts"
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["post", "user"], name="uniq_bookmark_post_user")
        ]
