from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models import Section, Stage, StageCategory, Tag, Task, TaskEvent, TaskNote, Workflow
from app.schemas import (
    PriorityLevel,
    TaskCreate,
    TaskDetailRead,
    TaskNoteCreate,
    TaskNoteRead,
    TaskRead,
    TaskStageMove,
    TaskUpdate,
)

router = APIRouter(prefix="/tasks", tags=["tasks"])


def _sync_tags(db: Session, task: Task, tag_names: list[str]) -> None:
    normalized = list(dict.fromkeys(name.strip() for name in tag_names if name.strip()))
    if not normalized:
        task.tags = []
        return

    existing = list(db.scalars(select(Tag).where(Tag.name.in_(normalized))))
    by_name = {tag.name: tag for tag in existing}
    tags: list[Tag] = []
    for name in normalized:
        tag = by_name.get(name)
        if tag is None:
            tag = Tag(name=name)
            db.add(tag)
        tags.append(tag)
    task.tags = tags


def _resolve_workflow_id(
    db: Session, requested_workflow_id: int | None, section: Section
) -> int:
    if requested_workflow_id is not None:
        if db.get(Workflow, requested_workflow_id) is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Workflow not found"
            )
        return requested_workflow_id

    if section.workflow_id is not None:
        return section.workflow_id

    default_workflow = db.scalar(select(Workflow).where(Workflow.is_default.is_(True)))
    if default_workflow is None:
        default_workflow = db.scalar(select(Workflow).order_by(Workflow.id).limit(1))
    if default_workflow is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="No workflow configured"
        )
    return default_workflow.id


def _get_task_detail_or_404(db: Session, task_id: int) -> Task:
    task = db.scalar(
        select(Task)
        .options(
            selectinload(Task.tags),
            selectinload(Task.current_stage),
            selectinload(Task.section),
            selectinload(Task.notes),
            selectinload(Task.events),
        )
        .where(Task.id == task_id)
    )
    if task is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    return task


@router.get("", response_model=list[TaskRead])
def list_tasks(
    q: str | None = Query(
        default=None, description="Search by task ID, title, description, notes, or tag"
    ),
    section_id: int | None = None,
    stage_id: int | None = None,
    category: StageCategory | None = None,
    priority: PriorityLevel | None = None,
    tag: str | None = None,
    db: Session = Depends(get_db),
) -> list[Task]:
    query = (
        select(Task)
        .options(selectinload(Task.tags))
        .order_by(Task.section_id, Task.position, Task.id)
    )

    if q is not None and q.strip():
        term = q.strip()
        pattern = f"%{term}%"
        query = query.outerjoin(Task.notes).outerjoin(Task.tags).distinct()
        text_match = or_(
            Task.title.ilike(pattern),
            Task.description.ilike(pattern),
            TaskNote.content.ilike(pattern),
            Tag.name.ilike(pattern),
        )
        numeric_candidate = term.lstrip("#")
        if numeric_candidate.isdigit():
            query = query.where(or_(Task.id == int(numeric_candidate), text_match))
        else:
            query = query.where(text_match)

    if section_id is not None:
        query = query.where(Task.section_id == section_id)
    if stage_id is not None:
        query = query.where(Task.current_stage_id == stage_id)
    if category is not None:
        query = query.join(Task.current_stage).where(Stage.category == category.value)
    if priority is not None:
        query = query.where(Task.priority == priority.value)
    if tag is not None and tag.strip():
        query = query.where(Task.tags.any(Tag.name == tag.strip()))

    return list(db.scalars(query))


@router.post("", response_model=TaskDetailRead, status_code=status.HTTP_201_CREATED)
def create_task(payload: TaskCreate, db: Session = Depends(get_db)) -> Task:
    section = db.get(Section, payload.section_id)
    if section is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Section not found")

    workflow_id = _resolve_workflow_id(db, payload.workflow_id, section)
    first_stage = db.scalar(
        select(Stage)
        .where(Stage.workflow_id == workflow_id)
        .order_by(Stage.position, Stage.id)
        .limit(1)
    )
    if first_stage is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Workflow has no stages"
        )

    max_position = db.scalar(
        select(func.max(Task.position)).where(Task.section_id == payload.section_id)
    )
    next_position = 0 if max_position is None else max_position + 1

    task = Task(
        title=payload.title,
        description=payload.description,
        section_id=payload.section_id,
        workflow_id=workflow_id,
        current_stage_id=first_stage.id,
        priority=payload.priority.value,
        position=next_position,
        completed_at=datetime.now(UTC) if first_stage.is_terminal else None,
    )
    _sync_tags(db, task, payload.tags)
    db.add(task)
    db.flush()

    db.add(
        TaskEvent(
            task_id=task.id,
            event_type="created",
            from_stage_name=None,
            to_stage_name=first_stage.name,
        )
    )
    db.commit()
    return _get_task_detail_or_404(db, task.id)


@router.get("/{task_id}", response_model=TaskDetailRead)
def get_task(task_id: int, db: Session = Depends(get_db)) -> Task:
    return _get_task_detail_or_404(db, task_id)


@router.patch("/{task_id}", response_model=TaskDetailRead)
def update_task(
    task_id: int, payload: TaskUpdate, db: Session = Depends(get_db)
) -> Task:
    task = _get_task_detail_or_404(db, task_id)
    data = payload.model_dump(exclude_unset=True)

    if "section_id" in data and data["section_id"] is not None:
        if db.get(Section, data["section_id"]) is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Section not found"
            )

    if "priority" in data and data["priority"] is not None:
        data["priority"] = data["priority"].value

    tags = data.pop("tags", None)
    for field, value in data.items():
        setattr(task, field, value)

    if tags is not None:
        _sync_tags(db, task, tags)

    db.commit()
    return _get_task_detail_or_404(db, task_id)


@router.post("/{task_id}/move", response_model=TaskDetailRead)
def move_task_stage(
    task_id: int, payload: TaskStageMove, db: Session = Depends(get_db)
) -> Task:
    task = _get_task_detail_or_404(db, task_id)
    target_stage = db.get(Stage, payload.stage_id)
    if target_stage is None or target_stage.workflow_id != task.workflow_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Target stage does not belong to this task's workflow",
        )

    previous_stage_name = task.current_stage.name
    task.current_stage_id = target_stage.id
    task.completed_at = datetime.now(UTC) if target_stage.is_terminal else None

    db.add(
        TaskEvent(
            task_id=task.id,
            event_type="stage_changed",
            from_stage_name=previous_stage_name,
            to_stage_name=target_stage.name,
        )
    )

    if payload.note is not None:
        db.add(
            TaskNote(
                task_id=task.id,
                stage_id=target_stage.id,
                stage_name_snapshot=target_stage.name,
                content=payload.note,
            )
        )

    db.commit()
    return _get_task_detail_or_404(db, task_id)


@router.post(
    "/{task_id}/notes", response_model=TaskNoteRead, status_code=status.HTTP_201_CREATED
)
def add_task_note(
    task_id: int, payload: TaskNoteCreate, db: Session = Depends(get_db)
) -> TaskNote:
    task = db.scalar(
        select(Task)
        .options(selectinload(Task.current_stage))
        .where(Task.id == task_id)
    )
    if task is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    note = TaskNote(
        task_id=task.id,
        stage_id=task.current_stage_id,
        stage_name_snapshot=task.current_stage.name,
        content=payload.content,
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    return note


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(task_id: int, db: Session = Depends(get_db)) -> None:
    task = db.get(Task, task_id)
    if task is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    db.delete(task)
    db.commit()
