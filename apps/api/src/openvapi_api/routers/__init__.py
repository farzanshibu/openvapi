from . import (
    agents,
    analytics,
    auth,
    calls,
    documents,
    knowledge_bases,
    search,
    tools,
)

ROUTERS = [
    auth.router,
    agents.router,
    knowledge_bases.router,
    documents.router,
    calls.router,
    analytics.router,
    search.router,
    tools.router,
]

__all__ = ["ROUTERS"]
