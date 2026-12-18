from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Section, Workflow
from app.schemas import SectionCreate, SectionRead, SectionUpdate

router = APIRouter(prefix="/sections", tags=["sections"])


@router.get("", response_model=list[SectionRead])
def list_sections(
    include_archived: bool = False, db: Session = Depends(get_db)
) -> list[Section]:
    query = select(Section).order_by(Section.position, Section.id)
    if not include_archived:
        query = query.where(Section.is_archived.is_(False))
    return list(db.scalars(query))


@router.post("", response_model=SectionRead, status_code=status.HTTP_201_CREATED)
def create_section(payload: SectionCreate, db: Session = Depends(get_db)) -> Section:
    if payload.workflow_id is not None and db.get(Workflow, payload.workflow_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workflow not found")

    if db.scalar(select(Section).where(Section.name == payload.name)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Section name already exists"
        )

    section = Section(
        name=payload.name,
        color=payload.color,
        position=payload.position,
        workflow_id=payload.workflow_id,
    )
    db.add(section)
    db.commit()
    db.refresh(section)
    return section


@router.patch("/{section_id}", response_model=SectionRead)
def update_section(
    section_id: int, payload: SectionUpdate, db: Session = Depends(get_db)
) -> Section:
    section = db.get(Section, section_id)
    if section is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Section not found")

    data = payload.model_dump(exclude_unset=True)
    if "name" in data and data["name"] != section.name:
        if db.scalar(select(Section).where(Section.name == data["name"])):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT, detail="Section name already exists"
            )

    if data.get("workflow_id") is not None and db.get(Workflow, data["workflow_id"]) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workflow not found")

    for field, value in data.items():
        setattr(section, field, value)

    db.commit()
    db.refresh(section)
    return section
