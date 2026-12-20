from datetime import UTC, date, datetime, time, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models import Section, StageCategory, Task
from app.schemas import (
    ManagerReportSummary,
    PriorityLevel,
    ReportTaskItem,
    TaskEventRead,
    TaskNoteRead,
)

router = APIRouter(prefix="/reports", tags=["reports"])


def _as_utc(dt: datetime) -> datetime:
    # SQLite returns naive datetimes even for timezone=True columns.
    return dt.replace(tzinfo=UTC) if dt.tzinfo is None else dt.astimezone(UTC)


@router.get("/summary", response_model=ManagerReportSummary)
def get_manager_report(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    section_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
) -> ManagerReportSummary:
    if section_id is not None and db.get(Section, section_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Section not found")

    today = datetime.now(UTC).date()
    resolved_end = end_date or today
    resolved_start = start_date or (resolved_end - timedelta(days=6))

    if resolved_start > resolved_end:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="start_date must be on or before end_date",
        )

    start_dt = datetime.combine(resolved_start, time.min, tzinfo=UTC)
    end_dt = datetime.combine(resolved_end, time.max, tzinfo=UTC)

    query = (
        select(Task)
        .options(
            selectinload(Task.section),
            selectinload(Task.current_stage),
            selectinload(Task.tags),
            selectinload(Task.notes),
            selectinload(Task.events),
        )
        .order_by(Task.section_id, Task.position, Task.id)
    )
    if section_id is not None:
        query = query.where(Task.section_id == section_id)

    tasks = list(db.scalars(query))

    completed: list[ReportTaskItem] = []
    active: list[ReportTaskItem] = []
    waiting: list[ReportTaskItem] = []
    intake: list[ReportTaskItem] = []

    for task in tasks:
        notes_in_range = [
            TaskNoteRead.model_validate(note)
            for note in task.notes
            if start_dt <= _as_utc(note.created_at) <= end_dt
        ]
        events_in_range = [
            TaskEventRead.model_validate(ev)
            for ev in task.events
            if start_dt <= _as_utc(ev.created_at) <= end_dt
        ]

        item = ReportTaskItem(
            id=task.id,
            title=task.title,
            section_name=task.section.name,
            section_color=task.section.color,
            stage_name=task.current_stage.name,
            stage_color=task.current_stage.color,
            stage_category=StageCategory(task.current_stage.category),
            priority=PriorityLevel(task.priority),
            tags=[tag.name for tag in task.tags],
            created_at=task.created_at,
            updated_at=task.updated_at,
            completed_at=task.completed_at,
            notes_in_range=notes_in_range,
            events_in_range=events_in_range,
        )

        if task.completed_at is not None:
            completed_at_utc = _as_utc(task.completed_at)
            if start_dt <= completed_at_utc <= end_dt:
                completed.append(item)
            continue

        category = task.current_stage.category
        if category in (StageCategory.ACTIVE.value, StageCategory.READY.value):
            active.append(item)
        elif category == StageCategory.WAITING.value:
            waiting.append(item)
        elif category == StageCategory.INTAKE.value:
            intake.append(item)

    return ManagerReportSummary(
        start_date=resolved_start,
        end_date=resolved_end,
        section_id=section_id,
        total_completed=len(completed),
        total_active=len(active),
        total_waiting=len(waiting),
        total_intake=len(intake),
        completed=completed,
        active=active,
        waiting=waiting,
        intake=intake,
    )
