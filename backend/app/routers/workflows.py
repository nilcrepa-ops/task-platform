from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models import Stage, Task, Workflow
from app.schemas import (
    StageCreate,
    StageRead,
    StageUpdate,
    WorkflowCreate,
    WorkflowRead,
    WorkflowUpdate,
)

router = APIRouter(tags=["workflows"])


def _get_workflow_or_404(db: Session, workflow_id: int) -> Workflow:
    workflow = db.scalar(
        select(Workflow)
        .options(selectinload(Workflow.stages))
        .where(Workflow.id == workflow_id)
    )
    if workflow is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workflow not found")
    return workflow


@router.get("/workflows", response_model=list[WorkflowRead])
def list_workflows(db: Session = Depends(get_db)) -> list[Workflow]:
    return list(
        db.scalars(
            select(Workflow).options(selectinload(Workflow.stages)).order_by(Workflow.id)
        )
    )


@router.post("/workflows", response_model=WorkflowRead, status_code=status.HTTP_201_CREATED)
def create_workflow(payload: WorkflowCreate, db: Session = Depends(get_db)) -> Workflow:
    if db.scalar(select(Workflow).where(Workflow.name == payload.name)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Workflow name already exists"
        )

    if payload.is_default:
        db.execute(update(Workflow).values(is_default=False))

    workflow = Workflow(
        name=payload.name,
        description=payload.description,
        is_default=payload.is_default,
        stages=[
            Stage(
                name=s.name,
                color=s.color,
                category=s.category.value,
                position=s.position,
                is_terminal=s.is_terminal,
            )
            for s in payload.stages
        ],
    )
    db.add(workflow)
    db.commit()
    return _get_workflow_or_404(db, workflow.id)


@router.patch("/workflows/{workflow_id}", response_model=WorkflowRead)
def update_workflow(
    workflow_id: int, payload: WorkflowUpdate, db: Session = Depends(get_db)
) -> Workflow:
    workflow = _get_workflow_or_404(db, workflow_id)
    data = payload.model_dump(exclude_unset=True)

    if "name" in data and data["name"] != workflow.name:
        if db.scalar(select(Workflow).where(Workflow.name == data["name"])):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT, detail="Workflow name already exists"
            )

    if data.get("is_default") is True:
        db.execute(update(Workflow).where(Workflow.id != workflow_id).values(is_default=False))

    for field, value in data.items():
        setattr(workflow, field, value)

    db.commit()
    return _get_workflow_or_404(db, workflow_id)


@router.post(
    "/workflows/{workflow_id}/stages",
    response_model=StageRead,
    status_code=status.HTTP_201_CREATED,
)
def add_stage(
    workflow_id: int, payload: StageCreate, db: Session = Depends(get_db)
) -> Stage:
    _get_workflow_or_404(db, workflow_id)
    stage = Stage(
        workflow_id=workflow_id,
        name=payload.name,
        color=payload.color,
        category=payload.category.value,
        position=payload.position,
        is_terminal=payload.is_terminal,
    )
    db.add(stage)
    db.commit()
    db.refresh(stage)
    return stage


@router.patch("/stages/{stage_id}", response_model=StageRead)
def update_stage(
    stage_id: int, payload: StageUpdate, db: Session = Depends(get_db)
) -> Stage:
    stage = db.get(Stage, stage_id)
    if stage is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Stage not found")

    data = payload.model_dump(exclude_unset=True)
    if "category" in data and data["category"] is not None:
        data["category"] = data["category"].value

    for field, value in data.items():
        setattr(stage, field, value)

    db.commit()
    db.refresh(stage)
    return stage


@router.delete("/stages/{stage_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_stage(stage_id: int, db: Session = Depends(get_db)) -> None:
    stage = db.get(Stage, stage_id)
    if stage is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Stage not found")

    in_use = db.scalar(select(Task.id).where(Task.current_stage_id == stage_id).limit(1))
    if in_use is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete stage while tasks are assigned to it",
        )

    stage_count = db.scalar(
        select(func.count(Stage.id)).where(Stage.workflow_id == stage.workflow_id)
    )
    if stage_count is not None and stage_count <= 1:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete the last stage of a workflow",
        )

    db.delete(stage)
    db.commit()
