from celery import shared_task
from apps.smartmatch.services import (
    recompute_recommendations_for_candidate,
    recompute_recommendations_for_job,
)


@shared_task(
    bind=True,
    name="apps.smartmatch.tasks.recompute_candidate_smartmatches_task",
    autoretry_for=(Exception,),
    retry_backoff=True,
    retry_kwargs={"max_retries": 3},
)
def recompute_candidate_smartmatches_task(self, candidate_id: str, notify: bool = True):
    count = recompute_recommendations_for_candidate(candidate_id, notify=notify)
    return {"candidate_id": candidate_id, "jobs_evaluated": count}


def enqueue_candidate_smartmatch(candidate_id: str, notify: bool = True) -> None:
    """Trigger SmartMatch recalculation without blocking local dev HTTP requests."""
    import sys
    import threading
    from django.conf import settings
    from django.db import close_old_connections

    in_test = "pytest" in sys.modules or "test" in sys.argv
    if getattr(settings, "CELERY_TASK_ALWAYS_EAGER", False) and not in_test:
        def _run_async():
            close_old_connections()
            try:
                recompute_candidate_smartmatches_task.delay(candidate_id, notify=notify)
            finally:
                close_old_connections()

        threading.Thread(target=_run_async, daemon=True, name=f"smartmatch-cand-{str(candidate_id)[:8]}").start()
        return

    recompute_candidate_smartmatches_task.delay(candidate_id, notify=notify)


@shared_task(
    bind=True,
    name="apps.smartmatch.tasks.recompute_job_smartmatches_task",
    autoretry_for=(Exception,),
    retry_backoff=True,
    retry_kwargs={"max_retries": 3},
)
def recompute_job_smartmatches_task(self, job_id: str, notify: bool = True):
    count = recompute_recommendations_for_job(job_id, notify=notify)
    return {"job_id": job_id, "candidates_evaluated": count}
