from .email_subscribe import app
import time, random
import logging
import sentry_sdk

@app.task(bind=True, default_queue='celery-new-subscriptions')
def sendEmail(self, email):
  try:
    x = random.randrange(5)
    if x == 0:
        raise Exception("sending email error")
    time.sleep(x)
    logging.info("Sending email to: " + email)
    sentry_sdk.metrics.count("email.send", 1, attributes={"outcome": "sent", "attempt": str(self.request.retries)})
    return x
  except Exception as e:
      sentry_sdk.metrics.count("email.send", 1, attributes={"outcome": "retry" if self.request.retries < 5 else "exhausted", "attempt": str(self.request.retries)})
      raise self.retry(exc=e, countdown=10, max_retries=5)
