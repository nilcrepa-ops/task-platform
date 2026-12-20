from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Stage, StageCategory, Workflow


def seed_defaults(db: Session) -> None:
    """Populate the default 4-stage workflow on first run."""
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
            color="#475569",
            category=StageCategory.INTAKE.value,
            position=0,
            is_terminal=False,
        ),
        Stage(
            name="In Progress",
            color="#7c3aed",
            category=StageCategory.ACTIVE.value,
            position=1,
            is_terminal=False,
        ),
        Stage(
            name="Waiting for Response",
            color="#0d9488",
            category=StageCategory.WAITING.value,
            position=2,
            is_terminal=False,
        ),
        Stage(
            name="Done",
            color="#059669",
            category=StageCategory.DONE.value,
            position=3,
            is_terminal=True,
        ),
    ]
    db.add(default_workflow)
    db.commit()
