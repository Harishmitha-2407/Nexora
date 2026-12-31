from celery import shared_task
from apps.resumes.services import process_resume_synchronously


@shared_task(
    bind=True,
    name="apps.resumes.tasks.parse_resume_task",
    autoretry_for=(Exception,),
    retry_backoff=True,
    retry_kwargs={"max_retries": 3},
)
def parse_resume_task(self, resume_id: str):
    process_resume_synchronously(resume_id)
    return {"resume_id": resume_id, "status": "COMPLETED"}
