from uuid import UUID

from fastapi import APIRouter, HTTPException, status
from openvapi_db.models import Agent
from sqlalchemy.orm.attributes import flag_modified

from ..deps import CurrentUser, DbSession
from ..schemas import ToolDefinition

router = APIRouter(prefix="/tools", tags=["tools"])


@router.post("/validate", response_model=ToolDefinition)
async def validate_tool(body: ToolDefinition, user: CurrentUser) -> ToolDefinition:
    # Pydantic already enforced the shape + the 4-type Literal; echo it back validated.
    return body


@router.put("/{agent_id}", response_model=list[ToolDefinition])
async def set_agent_tools(
    agent_id: UUID,
    tools: list[ToolDefinition],
    db: DbSession,
    user: CurrentUser,
) -> list[ToolDefinition]:
    agent = await db.get(Agent, agent_id)
    if agent is None or agent.organization_id != user.organization_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Agent not found")

    config = dict(agent.config or {})
    config["tools"] = [t.model_dump() for t in tools]
    agent.config = config
    flag_modified(agent, "config")
    await db.commit()
    return tools


@router.get("/{agent_id}", response_model=list[ToolDefinition])
async def get_agent_tools(
    agent_id: UUID, db: DbSession, user: CurrentUser
) -> list[ToolDefinition]:
    agent = await db.get(Agent, agent_id)
    if agent is None or agent.organization_id != user.organization_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Agent not found")
    return [ToolDefinition(**t) for t in (agent.config or {}).get("tools", [])]
