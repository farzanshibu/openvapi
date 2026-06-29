from uuid import UUID

from fastapi import APIRouter, HTTPException, status
from openvapi_db.models import Agent
from sqlalchemy import select

from ..deps import CurrentUser, DbSession
from ..schemas import AgentCreate, AgentRead, AgentUpdate

router = APIRouter(prefix="/agents", tags=["agents"])


@router.post("", response_model=AgentRead, status_code=status.HTTP_201_CREATED)
async def create_agent(body: AgentCreate, db: DbSession, user: CurrentUser) -> Agent:
    agent = Agent(organization_id=user.organization_id, **body.model_dump())
    db.add(agent)
    await db.commit()
    await db.refresh(agent)
    return agent


@router.get("", response_model=list[AgentRead])
async def list_agents(db: DbSession, user: CurrentUser) -> list[Agent]:
    rows = await db.scalars(
        select(Agent).where(Agent.organization_id == user.organization_id)
    )
    return list(rows)


@router.get("/{agent_id}", response_model=AgentRead)
async def get_agent(agent_id: UUID, db: DbSession, user: CurrentUser) -> Agent:
    agent = await db.get(Agent, agent_id)
    if agent is None or agent.organization_id != user.organization_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Agent not found")
    return agent


@router.put("/{agent_id}", response_model=AgentRead)
async def update_agent(
    agent_id: UUID, body: AgentUpdate, db: DbSession, user: CurrentUser
) -> Agent:
    agent = await db.get(Agent, agent_id)
    if agent is None or agent.organization_id != user.organization_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Agent not found")
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(agent, field, value)
    await db.commit()
    await db.refresh(agent)
    return agent
