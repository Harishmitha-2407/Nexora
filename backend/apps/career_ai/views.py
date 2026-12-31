from django.db.models import Avg, Count, Max, Q, Sum
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.candidates.models import CandidateProfile
from apps.career_ai.models import (
    AIConversation,
    AIMessage,
    BrainGameAttempt,
    BrainGameStreak,
    CareerChallenge,
    CareerChallengeSubmission,
    CareerRoadmap,
    MockInterview,
    MockInterviewQuestion,
    RoadmapMilestone,
    SkillGapAnalysis,
)
from apps.career_ai.streak_service import (
    check_and_notify_missed_brain_game_day,
    compute_user_streak_metrics,
)
from apps.career_ai.serializers import (
    AIConversationSerializer,
    BrainGameAttemptSerializer,
    CareerChallengeSerializer,
    CareerChallengeSubmissionSerializer,
    CareerRoadmapSerializer,
    MockInterviewQuestionSerializer,
    MockInterviewSerializer,
    RoadmapMilestoneSerializer,
    SkillGapAnalysisSerializer,
)
from apps.career_ai.services import (
    create_career_roadmap,
    create_mock_interview,
    evaluate_mock_answer,
    run_skill_gap_analysis,
)
from apps.integrations.llm_provider import generate_career_ai_reply
from apps.jobs.models import Job


class CareerAssistantView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        convs = AIConversation.objects.prefetch_related("messages").filter(user=request.user)
        return Response(AIConversationSerializer(convs, many=True).data)

    def post(self, request):
        prompt = (request.data.get("message") or "").strip()
        if not prompt:
            return Response({"message": ["Prompt message is required."]}, status=400)
        conv_id = request.data.get("conversation_id")
        conv = (
            AIConversation.objects.filter(id=conv_id, user=request.user).first()
            if conv_id
            else None
        )
        if not conv:
            conv = AIConversation.objects.create(user=request.user, title=prompt[:80])
        elif not conv.messages.exists() and conv.title in ("New Career Session", "Career Coaching Session", ""):
            conv.title = prompt[:80]
            conv.save(update_fields=["title", "updated_at"])

        AIMessage.objects.create(conversation=conv, sender="USER", content=prompt)

        profile = CandidateProfile.objects.filter(user=request.user).first()
        skills: list[str] = []
        career_goal = ""
        if profile:
            skills = list(profile.skills.values_list("canonical_name", flat=True))
            career_goal = profile.career_goal or ""
        context_str = f"Role={request.user.role_code}, Skills={skills}, Goal={career_goal}"

        history = [
            {"sender": msg.sender, "content": msg.content}
            for msg in conv.messages.order_by("created_at")
            if msg.content != prompt
        ][-6:]

        ai_out = generate_career_ai_reply(
            prompt,
            context_summary=context_str,
            profile_data={
                "role_code": request.user.role_code,
                "skills": skills,
                "career_goal": career_goal,
            },
            history=history,
        )
        AIMessage.objects.create(
            conversation=conv,
            sender="ASSISTANT",
            content=ai_out["reply"],
            provider=ai_out["provider"],
        )
        conv.save(update_fields=["updated_at"])
        return Response(AIConversationSerializer(conv).data, status=status.HTTP_201_CREATED)


class CareerAssistantSessionCreateView(APIView):
    """Create a fresh persistent Career AI chat session."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        title = (request.data.get("title") or "New Career Session").strip()[:160] or "New Career Session"
        conv = AIConversation.objects.create(user=request.user, title=title)
        return Response(AIConversationSerializer(conv).data, status=status.HTTP_201_CREATED)


class CareerAssistantSessionDetailView(APIView):
    """Rename or delete a user's Career AI chat session."""

    permission_classes = [IsAuthenticated]

    def patch(self, request, conv_id):
        conv = AIConversation.objects.filter(id=conv_id, user=request.user).first()
        if not conv:
            return Response({"detail": "Conversation not found."}, status=status.HTTP_404_NOT_FOUND)
        title = (request.data.get("title") or "").strip()[:160]
        if not title:
            return Response({"title": ["Session title is required."]}, status=status.HTTP_400_BAD_REQUEST)
        conv.title = title
        conv.save(update_fields=["title", "updated_at"])
        return Response(AIConversationSerializer(conv).data)

    def delete(self, request, conv_id):
        conv = AIConversation.objects.filter(id=conv_id, user=request.user).first()
        if not conv:
            return Response({"detail": "Conversation not found."}, status=status.HTTP_404_NOT_FOUND)
        conv.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class SkillGapView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        items = SkillGapAnalysis.objects.filter(user=request.user)[:10]
        return Response(SkillGapAnalysisSerializer(items, many=True).data)

    def post(self, request):
        target_job_id = request.data.get("target_job")
        target_role = request.data.get("target_role", "")
        job = Job.objects.filter(id=target_job_id).first() if target_job_id else None
        res = run_skill_gap_analysis(request.user, target_role=target_role, target_job=job)
        return Response(SkillGapAnalysisSerializer(res).data, status=status.HTTP_201_CREATED)


class SkillGapDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, gap_id):
        item = SkillGapAnalysis.objects.filter(id=gap_id, user=request.user).first()
        if not item:
            return Response({"detail": "Skill gap analysis not found."}, status=status.HTTP_404_NOT_FOUND)
        item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class CareerRoadmapViewSet(viewsets.ModelViewSet):
    serializer_class = CareerRoadmapSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return CareerRoadmap.objects.prefetch_related("milestones").filter(user=self.request.user)

    def create(self, request, *args, **kwargs):
        goal = (request.data.get("career_goal") or "").strip()
        if not goal:
            return Response({"career_goal": ["Career goal is required."]}, status=400)
        level = request.data.get("current_level", "FRESHER")
        roadmap = create_career_roadmap(request.user, career_goal=goal, current_level=level)
        return Response(CareerRoadmapSerializer(roadmap).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="milestones/(?P<milestone_id>[^/.]+)/toggle")
    def toggle_milestone(self, request, pk=None, milestone_id=None):
        roadmap = self.get_object()
        ms = RoadmapMilestone.objects.filter(id=milestone_id, roadmap=roadmap).first()
        if not ms:
            return Response(status=404)
        ms.is_completed = not ms.is_completed
        ms.save(update_fields=["is_completed", "updated_at"])
        return Response(RoadmapMilestoneSerializer(ms).data)


class MockInterviewViewSet(viewsets.ModelViewSet):
    serializer_class = MockInterviewSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return MockInterview.objects.prefetch_related("questions").filter(user=self.request.user)

    def create(self, request, *args, **kwargs):
        target_role = (request.data.get("target_role") or "Software Engineer").strip()
        interview_type = request.data.get("interview_type", MockInterview.TypeChoices.TECHNICAL)
        iv = create_mock_interview(request.user, target_role=target_role, interview_type=interview_type)
        return Response(MockInterviewSerializer(iv).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="questions/(?P<question_id>[^/.]+)/answer")
    def submit_answer(self, request, pk=None, question_id=None):
        iv = self.get_object()
        q = MockInterviewQuestion.objects.filter(id=question_id, mock_interview=iv).first()
        if not q:
            return Response(status=404)
        ans = (request.data.get("answer") or "").strip()
        if not ans:
            return Response({"answer": ["Answer text is required."]}, status=400)
        evaluate_mock_answer(q, ans)
        if not iv.questions.filter(user_answer="").exists():
            iv.status = MockInterview.StatusChoices.COMPLETED
            iv.overall_feedback = "Practice session completed. Review per-question improvement guidance."
            iv.save(update_fields=["status", "overall_feedback", "updated_at"])
        return Response(MockInterviewQuestionSerializer(q).data)


class CareerChallengeViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = CareerChallengeSerializer
    permission_classes = [IsAuthenticated]
    queryset = CareerChallenge.objects.filter(is_active=True)

    @action(detail=True, methods=["post"])
    def submit(self, request, pk=None):
        challenge = self.get_object()
        ser = CareerChallengeSubmissionSerializer(data={**request.data, "challenge": challenge.id})
        ser.is_valid(raise_exception=True)
        sub, _ = CareerChallengeSubmission.objects.update_or_create(
            challenge=challenge,
            user=request.user,
            defaults={
                "github_url": ser.validated_data["github_url"],
                "live_demo_url": ser.validated_data.get("live_demo_url", ""),
                "notes": ser.validated_data.get("notes", ""),
            },
        )
        return Response(CareerChallengeSubmissionSerializer(sub).data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["get"], url_path="my-submissions")
    def my_submissions(self, request):
        subs = CareerChallengeSubmission.objects.select_related("challenge", "user").filter(
            user=request.user
        )
        return Response(CareerChallengeSubmissionSerializer(subs, many=True).data)


class BrainGameAttemptView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        try:
            check_and_notify_missed_brain_game_day(request.user)
        except Exception:
            pass
        streak_metrics = compute_user_streak_metrics(request.user)

        game_filter = request.query_params.get("game_type", "").strip()
        qs = BrainGameAttempt.objects.filter(user=request.user)
        if game_filter:
            qs = qs.filter(game_type=game_filter)
        solved_qs = qs.filter(solved=True)
        agg = solved_qs.aggregate(
            best_score=Max("score"),
            avg_score=Avg("score"),
            total_score=Sum("score"),
        )

        # Global leaderboard aggregated from real DB attempts
        lb_base = BrainGameAttempt.objects.filter(user__is_active=True)
        if game_filter:
            lb_base = lb_base.filter(game_type=game_filter)

        lb_rows = list(
            lb_base.values("user__id", "user__full_name", "user__role_code")
            .annotate(
                total_score=Sum("score"),
                puzzles_solved=Count("id", filter=Q(solved=True)),
                best_score=Max("score"),
                games_played=Count("id"),
            )
            .order_by("-total_score", "-puzzles_solved", "-best_score")
        )

        visible_user_ids = [r["user__id"] for r in lb_rows[:15]]
        visible_user_ids.append(request.user.id)
        streak_map = {
            str(s.user_id): (s.current_streak, s.longest_streak)
            for s in BrainGameStreak.objects.filter(user_id__in=visible_user_ids)
        }

        leaderboard = []
        my_rank = None
        for idx, row in enumerate(lb_rows, start=1):
            is_me = str(row["user__id"]) == str(request.user.id)
            if is_me:
                my_rank = idx
            if idx <= 15 or is_me:
                uid_str = str(row["user__id"])
                cur_st, best_st = streak_map.get(uid_str, (0, 0))
                leaderboard.append(
                    {
                        "rank": idx,
                        "user_id": uid_str,
                        "full_name": row["user__full_name"],
                        "role_code": row["user__role_code"],
                        "total_score": row["total_score"] or 0,
                        "puzzles_solved": row["puzzles_solved"] or 0,
                        "best_score": row["best_score"] or 0,
                        "games_played": row["games_played"] or 0,
                        "current_streak": cur_st,
                        "longest_streak": best_st,
                        "is_me": is_me,
                    }
                )

        return Response(
            {
                "total_solved": solved_qs.count(),
                "total_attempts": qs.count(),
                "total_score": agg["total_score"] or 0,
                "best_score": agg["best_score"] or 0,
                "average_score": round(float(agg["avg_score"] or 0), 1),
                "my_rank": my_rank,
                "streak": streak_metrics,
                "solved_puzzle_ids": list(solved_qs.values_list("puzzle_id", flat=True).distinct()),
                "recent_attempts": BrainGameAttemptSerializer(qs[:15], many=True).data,
                "leaderboard": leaderboard,
            }
        )

    def post(self, request):
        ser = BrainGameAttemptSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        obj = ser.save(user=request.user)
        streak_metrics = compute_user_streak_metrics(request.user)
        return Response(
            {**BrainGameAttemptSerializer(obj).data, "streak": streak_metrics},
            status=status.HTTP_201_CREATED,
        )
