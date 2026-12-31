from datetime import timedelta
from decimal import Decimal
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from apps.accounts.models import Role, RoleChoices, SystemConfiguration, User
from apps.ai_matching.engine.taxonomy import DEFAULT_SKILL_TAXONOMY
from apps.ai_matching.models import SkillTaxonomy
from apps.candidates.models import (
    CandidateProfile,
    CandidateSkill,
    ConsentRecord,
    Education,
    Experience,
    Project,
)
from apps.career_ai.models import BrainGameAttempt, CareerChallenge
from apps.communities.models import CareerEvent, Group, GroupMember
from apps.companies.models import Company, CompanyMembership, CompanySettings, Department, Team
from apps.jobs.models import ApplicationQuestion, Job, JobSkill
from apps.notifications.models import EmailTemplate
from apps.notifications.services import DEFAULT_TEMPLATES
from apps.profiles.models import ProfilePrivacySetting
from apps.smartmatch.models import CandidateJobPreference, JobRecommendation
from apps.smartmatch.services import recompute_recommendations_for_candidate
from apps.social.models import Post


class Command(BaseCommand):
    help = "Seed NEXORA roles, taxonomy, email templates, demo accounts, communities, events, challenges, and jobs."

    @transaction.atomic
    def handle(self, *args, **options):
        SystemConfiguration.get_solo()

        for code, label in RoleChoices.choices:
            Role.objects.get_or_create(code=code, defaults={"name": label})

        for canonical, aliases in DEFAULT_SKILL_TAXONOMY.items():
            SkillTaxonomy.objects.get_or_create(
                canonical_name=canonical,
                defaults={"category": "Technical", "aliases": aliases},
            )

        for key, tpl in DEFAULT_TEMPLATES.items():
            EmailTemplate.objects.get_or_create(
                company=None,
                template_key=key,
                defaults={"subject": tpl["subject"], "body_text": tpl["body_text"], "is_active": True},
            )

        super_admin, created = User.objects.get_or_create(
            email="superadmin@smartats.local",
            defaults={
                "full_name": "Platform Super Admin",
                "role_code": RoleChoices.SUPER_ADMIN,
                "is_staff": True,
                "is_superuser": True,
                "is_verified": True,
                "onboarding_completed": True,
            },
        )
        if created:
            super_admin.set_password("Admin@12345")
            super_admin.save()

        company, _ = Company.objects.get_or_create(
            slug="novatech-ai",
            defaults={
                "name": "NovaTech AI Labs",
                "industry": "Enterprise Software & AI",
                "company_size": "201-1000",
                "location": "Bengaluru, India",
                "website": "https://novatech-ai.example.com",
                "description": "Cloud-native enterprise AI and data engineering company.",
                "culture": "Engineering-first culture focused on open technical RFCs, mentorship, and measurable product impact.",
                "benefits": ["Hybrid Flexibility", "Learning Budget", "Health & Wellness", "Stock Options"],
                "is_verified": True,
            },
        )
        CompanySettings.objects.get_or_create(company=company)
        eng_dept, _ = Department.objects.get_or_create(company=company, name="Engineering")
        ai_dept, _ = Department.objects.get_or_create(company=company, name="Data & AI")
        platform_team, _ = Team.objects.get_or_create(
            company=company, name="Core Platform Hiring", defaults={"department": eng_dept}
        )

        demo_staff = [
            ("companyadmin@smartats.local", "Ananya Rao", RoleChoices.COMPANY_ADMIN, eng_dept, "VP of People"),
            ("recruiter@smartats.local", "Rohan Mehta", RoleChoices.RECRUITER, eng_dept, "Senior Technical Recruiter"),
            ("hiringmanager@smartats.local", "Priya Nair", RoleChoices.HIRING_MANAGER, eng_dept, "Engineering Manager"),
            ("interviewer@smartats.local", "Karthik Iyer", RoleChoices.INTERVIEWER, ai_dept, "Staff ML Engineer"),
        ]
        staff_users = {}
        for email, name, role, dept, title in demo_staff:
            u, u_created = User.objects.get_or_create(
                email=email,
                defaults={
                    "full_name": name,
                    "role_code": role,
                    "is_verified": True,
                    "onboarding_completed": True,
                },
            )
            if u_created:
                u.set_password("Demo@12345")
                u.save()
            CompanyMembership.objects.get_or_create(
                user=u,
                company=company,
                defaults={"role_code": role, "department": dept, "team": platform_team, "job_title": title},
            )
            ProfilePrivacySetting.objects.get_or_create(user=u)
            staff_users[role] = u

        jobs_spec = [
            {
                "slug": "senior-python-django-engineer",
                "title": "Senior Python / Django Backend Engineer",
                "department": eng_dept,
                "experience_level": Job.ExperienceLevelChoices.SENIOR,
                "description": "Design and scale multi-tenant REST APIs, Celery pipelines, and PostgreSQL data models.",
                "responsibilities": "Architect backend services, mentor junior engineers, enforce API security and automated test coverage.",
                "education_requirements": "Bachelor's in Computer Science or equivalent",
                "min_experience": Decimal("3.0"),
                "max_experience": Decimal("8.0"),
                "salary_min": Decimal("90000.00"),
                "salary_max": Decimal("140000.00"),
                "location": "Bengaluru / Remote",
                "work_mode": Job.WorkModeChoices.HYBRID,
                "req_skills": ["Python", "Django", "PostgreSQL", "REST API", "Docker", "Redis"],
                "pref_skills": ["Celery", "AWS", "Pytest"],
            },
            {
                "slug": "applied-nlp-ml-engineer",
                "title": "Applied NLP & Machine Learning Engineer",
                "department": ai_dept,
                "experience_level": Job.ExperienceLevelChoices.MID,
                "description": "Build semantic search, document extraction, and transformer-based ranking pipelines.",
                "responsibilities": "Train and evaluate embedding models, ensure fairness guardrails, deploy low-latency inference.",
                "education_requirements": "B.Tech / M.Tech in CS, AI, or Data Science",
                "min_experience": Decimal("2.0"),
                "max_experience": Decimal("6.0"),
                "salary_min": Decimal("100000.00"),
                "salary_max": Decimal("155000.00"),
                "location": "Remote",
                "work_mode": Job.WorkModeChoices.REMOTE,
                "req_skills": ["Python", "Machine Learning", "NLP", "Sentence Transformers", "PyTorch", "Scikit-learn"],
                "pref_skills": ["spaCy", "Docker", "PostgreSQL"],
            },
            {
                "slug": "frontend-react-typescript-engineer",
                "title": "Frontend React & TypeScript Engineer",
                "department": eng_dept,
                "experience_level": Job.ExperienceLevelChoices.FRESHER,
                "description": "Craft responsive enterprise SaaS interfaces using React, TypeScript, and Tailwind CSS.",
                "responsibilities": "Build accessible component systems, integrate REST APIs via TanStack Query, write Playwright E2E tests.",
                "education_requirements": "Bachelor's degree in Computer Science or related field",
                "min_experience": Decimal("0.0"),
                "max_experience": Decimal("3.0"),
                "salary_min": Decimal("65000.00"),
                "salary_max": Decimal("105000.00"),
                "location": "Hyderabad, India",
                "work_mode": Job.WorkModeChoices.HYBRID,
                "req_skills": ["React.js", "TypeScript", "JavaScript", "Tailwind CSS", "REST API"],
                "pref_skills": ["Playwright", "Vitest", "Docker"],
            },
        ]
        for spec in jobs_spec:
            job, j_created = Job.objects.get_or_create(
                slug=spec["slug"],
                defaults={
                    "company": company,
                    "department": spec["department"],
                    "recruiter": staff_users[RoleChoices.RECRUITER],
                    "hiring_manager": staff_users[RoleChoices.HIRING_MANAGER],
                    "created_by": staff_users[RoleChoices.RECRUITER],
                    "title": spec["title"],
                    "experience_level": spec["experience_level"],
                    "industry": company.industry,
                    "description": spec["description"],
                    "responsibilities": spec["responsibilities"],
                    "education_requirements": spec["education_requirements"],
                    "min_experience": spec["min_experience"],
                    "max_experience": spec["max_experience"],
                    "salary_min": spec["salary_min"],
                    "salary_max": spec["salary_max"],
                    "location": spec["location"],
                    "work_mode": spec["work_mode"],
                    "status": Job.StatusChoices.PUBLISHED,
                    "published_at": timezone.now(),
                },
            )
            if j_created:
                for s in spec["req_skills"]:
                    JobSkill.objects.create(job=job, name=s, canonical_name=s, is_required=True)
                for s in spec["pref_skills"]:
                    JobSkill.objects.create(job=job, name=s, canonical_name=s, is_required=False)
                ApplicationQuestion.objects.create(
                    job=job,
                    question_text="Are you legally authorized to work in the job location?",
                    question_type=ApplicationQuestion.QuestionTypeChoices.YES_NO,
                    is_required=True,
                    order=1,
                )

        # Demo Candidate / Job Seeker + Fresher + Mentor
        cand_user, c_created = User.objects.get_or_create(
            email="candidate@smartats.local",
            defaults={
                "full_name": "Arjun Verma",
                "phone": "+91-9876543210",
                "role_code": RoleChoices.CANDIDATE,
                "is_verified": True,
                "onboarding_completed": True,
            },
        )
        if c_created:
            cand_user.set_password("Demo@12345")
            cand_user.save()
        ProfilePrivacySetting.objects.get_or_create(user=cand_user)
        profile, p_created = CandidateProfile.objects.get_or_create(
            user=cand_user,
            defaults={
                "full_name": "Arjun Verma",
                "email": cand_user.email,
                "phone": "+91-9876543210",
                "location": "Bengaluru, India",
                "headline": "Backend & NLP Engineer (Python, Django, PostgreSQL, Docker)",
                "current_position": "Software Engineer II at CloudScale Systems",
                "summary": "4 years of experience designing scalable Django REST APIs, Celery background pipelines, and NLP matching services.",
                "total_experience_years": Decimal("4.0"),
                "career_goal": "Senior Backend / AI Platform Engineer",
                "github_url": "https://github.com/arjunverma-demo",
            },
        )
        if p_created:
            for sk in ["Python", "Django", "PostgreSQL", "REST API", "Docker", "Redis", "Celery", "NLP"]:
                CandidateSkill.objects.create(candidate=profile, name=sk, canonical_name=sk)
            Education.objects.create(
                candidate=profile, institution="NIT Karnataka", degree="B.Tech", field_of_study="Computer Science"
            )
            Experience.objects.create(
                candidate=profile,
                company_name="CloudScale Systems",
                job_title="Software Engineer II",
                description="Built Django microservices, PostgreSQL optimization, and Celery task workers.",
                is_current=True,
            )
            Project.objects.create(
                candidate=profile,
                title="Semantic Resume Matcher",
                description="Built an explainable Sentence-Transformers matching engine with FastAPI and PostgreSQL.",
                technologies=["Python", "Sentence Transformers", "PostgreSQL", "Docker"],
                github_url="https://github.com/arjunverma-demo/semantic-matcher",
            )
            ConsentRecord.objects.get_or_create(candidate=profile, consent_type="DATA_PROCESSING", defaults={"granted": True})
            ConsentRecord.objects.get_or_create(candidate=profile, consent_type="TALENT_POOL", defaults={"granted": True})

        mentor_user, m_created = User.objects.get_or_create(
            email="mentor@nexora.local",
            defaults={
                "full_name": "Dr. Meera Krishnan",
                "role_code": RoleChoices.CAREER_MENTOR,
                "is_verified": True,
                "onboarding_completed": True,
            },
        )
        if m_created:
            mentor_user.set_password("Demo@12345")
            mentor_user.save()
        ProfilePrivacySetting.objects.get_or_create(user=mentor_user)
        CandidateProfile.objects.get_or_create(
            user=mentor_user,
            defaults={
                "full_name": "Dr. Meera Krishnan",
                "email": mentor_user.email,
                "headline": "Principal Systems Architect & Career Mentor",
                "location": "Chennai, India",
                "total_experience_years": Decimal("12.0"),
            },
        )

        # Starter Community, Career Event, Challenge & Welcome Post
        grp, g_created = Group.objects.get_or_create(
            slug="python-ai-builders",
            defaults={
                "name": "Python & AI Engineering Builders",
                "description": "Share architecture patterns, Django optimization tips, and applied ML projects.",
                "category": "Engineering & AI",
                "created_by": mentor_user,
            },
        )
        if g_created:
            GroupMember.objects.create(group=grp, user=mentor_user, role=GroupMember.RoleChoices.ADMIN)

        CareerEvent.objects.get_or_create(
            title="Breaking Into Backend & AI Engineering (2026 Portfolio Workshop)",
            defaults={
                "description": "Live portfolio critique, system design fundamentals, and resume review Q&A.",
                "event_type": CareerEvent.EventTypeChoices.WORKSHOP,
                "host": mentor_user,
                "company": company,
                "starts_at": timezone.now() + timedelta(days=5),
                "ends_at": timezone.now() + timedelta(days=5, hours=2),
                "location": "Online Webinar",
            },
        )

        CareerChallenge.objects.get_or_create(
            title="Build a Rate-Limited REST API with PostgreSQL & Automated Tests",
            defaults={
                "category": "Backend Engineering",
                "difficulty": "BEGINNER",
                "description": "Design a multi-user API with JWT authentication, clean error handling, and Pytest coverage >= 80%.",
                "skills_tested": ["Python", "Django", "PostgreSQL", "REST API", "Pytest"],
            },
        )

        Post.objects.get_or_create(
            author=mentor_user,
            post_type=Post.PostTypeChoices.TEXT,
            defaults={
                "content": "Welcome to NEXORA! Build your Career Passport, connect with builders, and explore transparent AI skill gap roadmaps. #NEXORA #CareerGrowth #Engineering",
            },
        )
        first_job = Job.objects.filter(status=Job.StatusChoices.PUBLISHED).first()
        recruiter_user = staff_users[RoleChoices.RECRUITER]
        if first_job and not Post.objects.filter(author=recruiter_user, job=first_job).exists():
            Post.objects.create(
                author=recruiter_user,
                post_type=Post.PostTypeChoices.JOB_SHARE,
                job=first_job,
                content=(
                    f"We are hiring for {first_job.title} at {company.name} ({first_job.location})! "
                    "We value real-world problem solving, clean APIs, and strong fundamentals. Apply or explore SmartMatch now! #Hiring #Engineering #Careers"
                ),
            )
        if not Post.objects.filter(author=cand_user).exists():
            Post.objects.create(
                author=cand_user,
                post_type=Post.PostTypeChoices.TEXT,
                content=(
                    "Just shipped a Semantic Resume Matcher benchmark using Python, Sentence Transformers, and PostgreSQL indexing — cut candidate scoring latency by 60%. Happy to exchange feedback with fellow builders! #Python #NLP #BuildInPublic"
                ),
            )

        CandidateJobPreference.objects.get_or_create(
            user=cand_user,
            defaults={
                "preferred_roles": ["Backend Engineer", "Python Full Stack Developer", "AI Engineer"],
                "preferred_skills": ["Python", "Django", "PostgreSQL", "Docker", "React"],
                "preferred_locations": ["Bengaluru, India", "Remote"],
                "work_mode": "HYBRID",
                "min_relevance_threshold": 50,
            },
        )
        if not JobRecommendation.objects.filter(candidate=profile).exists():
            transaction.on_commit(lambda: recompute_recommendations_for_candidate(str(profile.id), notify=False))

        if not BrainGameAttempt.objects.exists():
            BrainGameAttempt.objects.create(
                user=mentor_user,
                game_type=BrainGameAttempt.GameTypeChoices.SPEED_BLITZ,
                puzzle_id="blitz-seed-1",
                puzzle_title="60s Speed Blitz Arena",
                solved=True,
                score=240,
                attempts_used=1,
                time_seconds=60,
            )
            BrainGameAttempt.objects.create(
                user=cand_user,
                game_type=BrainGameAttempt.GameTypeChoices.CODE_BREAKER,
                puzzle_id="word-REACT",
                puzzle_title="Code Breaker: REACT",
                solved=True,
                score=110,
                attempts_used=3,
                time_seconds=29,
            )
            BrainGameAttempt.objects.create(
                user=cand_user,
                game_type=BrainGameAttempt.GameTypeChoices.MEMORY_MATRIX,
                puzzle_id="matrix-lvl-5",
                puzzle_title="Memory Grid Level 5",
                solved=True,
                score=125,
                attempts_used=1,
                time_seconds=34,
            )

        self.stdout.write(self.style.SUCCESS("NEXORA seed data initialized successfully."))
