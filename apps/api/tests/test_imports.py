"""Smoke test: every router/task/schema module imports and the app boots."""
import importlib

MODULES = [
    "openvapi_api.config",
    "openvapi_api.security",
    "openvapi_api.deps",
    "openvapi_api.schemas",
    "openvapi_api.main",
    "openvapi_api.routers",
    "openvapi_api.routers.auth",
    "openvapi_api.routers.agents",
    "openvapi_api.routers.knowledge_bases",
    "openvapi_api.routers.documents",
    "openvapi_api.routers.calls",
    "openvapi_api.routers.analytics",
    "openvapi_api.routers.search",
    "openvapi_api.routers.tools",
    "openvapi_api.tasks",
    "openvapi_api.tasks.celery_app",
    "openvapi_api.tasks.embeddings",
    "openvapi_api.tasks.ocr",
    "openvapi_api.tasks.analytics",
]


def test_all_modules_import() -> None:
    for name in MODULES:
        importlib.import_module(name)


def test_app_has_health_and_routes() -> None:
    from openvapi_api.main import app

    paths = set(app.openapi()["paths"])
    assert "/health" in paths
    assert "/agents" in paths
    assert "/calls/start" in paths
    assert "/auth/login" in paths
    assert "/knowledge-bases" in paths
