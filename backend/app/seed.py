from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Section, Stage, StageCategory, Workflow


def seed_defaults(db: Session) -> None:
    """Populate the default 5-stage workflow and starter sections on first run."""
    existing_workflow = db.scalar(select(Workflow).limit(1))
    if existing_workflow is not None:
        return

    default_workflow = Workflow(
        name="Default Task Workflow",
        description="Standard lifecycle from intake to completion.",
        is_default=True,
    )
    default_workflow.stages = [
        Stage(
            name="Received",
            color="#64748b",
            category=StageCategory.INTAKE.value,
            position=0,
            is_terminal=False,
        ),
        Stage(
            name="Triaged",
            color="#3b82f6",
            category=StageCategory.READY.value,
            position=1,
            is_terminal=False,
        ),
        Stage(
            name="In Progress",
            color="#8b5cf6",
            category=StageCategory.ACTIVE.value,
            position=2,
            is_terminal=False,
        ),
        Stage(
            name="Waiting for Response",
            color="#f59e0b",
            category=StageCategory.WAITING.value,
            position=3,
            is_terminal=False,
        ),
        Stage(
            name="Done",
            color="#10b981",
            category=StageCategory.DONE.value,
            position=4,
            is_terminal=True,
        ),
    ]
    db.add(default_workflow)
    db.flush()

    db.add_all(
        [
            Section(
                name="Main Task",
                color="#8b5cf6",
                position=0,
                workflow_id=default_workflow.id,
            ),
            Section(
                name="Side Tasks",
                color="#3b82f6",
                position=1,
                workflow_id=default_workflow.id,
            ),
        ]
    )
    db.commit()
