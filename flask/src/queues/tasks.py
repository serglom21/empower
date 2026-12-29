from .email_subscribe import app
import time, random
import logging
import sentry_sdk

MAX_RETRIES = 5


def _set_worker_data(**values):
    """Telemetry only. Never raises."""
    try:
        root = sentry_sdk.get_current_scope().transaction
        if root is not None:
            for key, value in values.items():
                root.set_data(key, value)
    except Exception:
        pass


@app.task(bind=True, default_queue='celery-new-subscriptions')
def sendEmail(self, email):
  _set_worker_data(**{"subscribe.task_id": self.request.id,
                      "subscribe.attempt": self.request.retries + 1})
  try:
    x = random.randrange(5)
    if x == 0:
        raise Exception("sending email error")
    time.sleep(x)
    logging.info("Subscription email sent")
    _set_worker_data(**{"subscribe.outcome": "completed", "subscribe.failure_reason": "none"})
    sentry_sdk.metrics.count("subscribe.runs", 1, attributes={"subscribe.outcome": "completed"})
    return x
  except Exception as e:
      final = self.request.retries >= MAX_RETRIES
      _set_worker_data(**{"subscribe.outcome": "failed" if final else "retrying",
                          "subscribe.failure_reason": "send_error"})
      if final:
          sentry_sdk.set_tag("subscribe.failure_reason", "send_error")
          sentry_sdk.metrics.count("subscribe.runs", 1, attributes={
              "subscribe.outcome": "failed", "subscribe.failure_reason": "send_error"})
          logging.error("Subscription email failed", extra={
              "subscribe.task_id": self.request.id,
              "subscribe.failure_reason": "send_error",
              "subscribe.attempt": self.request.retries + 1})
      raise self.retry(exc=e, countdown=10, max_retries=MAX_RETRIES)
