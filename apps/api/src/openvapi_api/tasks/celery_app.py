from celery import Celery
from dotenv import load_dotenv

from ..config import get_settings

# Celery runs as its own process; load .env so task DB sessions (which read
# os.environ directly) and the broker URL resolve under `make dev`.
load_dotenv()

_settings = get_settings()

celery_app = Celery(
    "openvapi",
    broker=_settings.redis_url,
    backend=_settings.redis_url,
    include=[
        "openvapi_api.tasks.embeddings",
        "openvapi_api.tasks.ocr",
        "openvapi_api.tasks.analytics",
    ],
)
