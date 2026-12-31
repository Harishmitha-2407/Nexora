from django.conf import settings
from django.db import models
from apps.common.models import TimeStampedModel
from apps.jobs.models import Job


class SkillGapAnalysis(TimeStampedModel):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="skill_gap_analyses"
    )
    target_job = models.ForeignKey(
        Job, on_delete=models.SET_NULL, null=True, blank=True, related_name="skill_gap_analyses"
    )
    target_role = models.CharField(max_length=160)
    existing_skills = models.JSONField(default=list)
    missing_skills = models.JSONField(default=list)
    related_skills = models.JSONField(default=list)
    learning_recommendations = models.JSONField(default=list)
    coverage_percentage = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["-created_at"]


class CareerRoadmap(TimeStampedModel):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="career_roadmaps"
    )
    career_goal = models.CharField(max_length=160)
    current_level = models.CharField(max_length=40, default="FRESHER")
    target_skills = models.JSONField(default=list)

    class Meta:
        ordering = ["-created_at"]


class RoadmapMilestone(TimeStampedModel):
    roadmap = models.ForeignKey(
        CareerRoadmap, on_delete=models.CASCADE, related_name="milestones"
    )
    order = models.PositiveIntegerField(default=1)
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True, default="")
    suggested_project = models.CharField(max_length=255, blank=True, default="")
    is_completed = models.BooleanField(default=False)

    class Meta:
        ordering = ["order", "created_at"]


class MockInterview(TimeStampedModel):
    class TypeChoices(models.TextChoices):
        TECHNICAL = "TECHNICAL", "Technical"
        HR = "HR", "HR"
        BEHAVIORAL = "BEHAVIORAL", "Behavioral"

    class StatusChoices(models.TextChoices):
        IN_PROGRESS = "IN_PROGRESS", "In Progress"
        COMPLETED = "COMPLETED", "Completed"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="mock_interviews"
    )
    target_role = models.CharField(max_length=160)
    interview_type = models.CharField(
        max_length=20, choices=TypeChoices.choices, default=TypeChoices.TECHNICAL
    )
    status = models.CharField(
        max_length=20, choices=StatusChoices.choices, default=StatusChoices.IN_PROGRESS
    )
    overall_feedback = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["-created_at"]


class MockInterviewQuestion(TimeStampedModel):
    mock_interview = models.ForeignKey(
        MockInterview, on_delete=models.CASCADE, related_name="questions"
    )
    order = models.PositiveIntegerField(default=1)
    question_text = models.TextField()
    user_answer = models.TextField(blank=True, default="")
    ai_feedback = models.TextField(blank=True, default="")
    suggested_improvements = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["order"]


class AIConversation(TimeStampedModel):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="ai_conversations"
    )
    title = models.CharField(max_length=160, default="Career Coaching Session")

    class Meta:
        ordering = ["-updated_at"]


class AIMessage(TimeStampedModel):
    conversation = models.ForeignKey(
        AIConversation, on_delete=models.CASCADE, related_name="messages"
    )
    sender = models.CharField(max_length=16)  # USER | ASSISTANT
    content = models.TextField()
    provider = models.CharField(max_length=64, blank=True, default="")

    class Meta:
        ordering = ["created_at"]


class CareerChallenge(TimeStampedModel):
    title = models.CharField(max_length=200)
    category = models.CharField(max_length=80, default="Full-Stack")
    difficulty = models.CharField(max_length=24, default="BEGINNER")
    description = models.TextField()
    skills_tested = models.JSONField(default=list)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["-created_at"]


class CareerChallengeSubmission(TimeStampedModel):
    challenge = models.ForeignKey(
        CareerChallenge, on_delete=models.CASCADE, related_name="submissions"
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="challenge_submissions"
    )
    github_url = models.URLField()
    live_demo_url = models.URLField(blank=True, default="")
    notes = models.TextField(blank=True, default="")
    status = models.CharField(max_length=24, default="SUBMITTED")
    reviewer_feedback = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["challenge", "user"], name="uniq_challenge_submission")
        ]


class BrainGameAttempt(TimeStampedModel):
    class GameTypeChoices(models.TextChoices):
        PINPOINT = "PINPOINT", "Tech Pinpoint"
        LOGIC_GRID = "LOGIC_GRID", "4x4 Logic Sudoku"
        ALGO_SEQUENCE = "ALGO_SEQUENCE", "Algo & Pattern Zip"
        MEMORY_MATRIX = "MEMORY_MATRIX", "Memory Pattern Grid"
        CODE_BREAKER = "CODE_BREAKER", "Tech Code Breaker"
        SPEED_BLITZ = "SPEED_BLITZ", "60s Speed Blitz"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="brain_game_attempts"
    )
    game_type = models.CharField(max_length=24, choices=GameTypeChoices.choices, db_index=True)
    puzzle_id = models.CharField(max_length=64, db_index=True)
    puzzle_title = models.CharField(max_length=160)
    solved = models.BooleanField(default=True)
    score = models.PositiveIntegerField(default=0)
    attempts_used = models.PositiveIntegerField(default=1)
    time_seconds = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["-created_at"]


class BrainGameStreak(TimeStampedModel):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="brain_game_streak"
    )
    current_streak = models.PositiveIntegerField(default=0)
    longest_streak = models.PositiveIntegerField(default=0)
    total_days_played = models.PositiveIntegerField(default=0)
    last_played_date = models.DateField(null=True, blank=True, db_index=True)
    last_reminder_sent_date = models.DateField(null=True, blank=True)

    class Meta:
        ordering = ["-current_streak", "-longest_streak"]
