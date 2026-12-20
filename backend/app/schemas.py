from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models import PriorityLevel, StageCategory


class StageCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    color: str = Field(default="#64748b", max_length=32)
    category: StageCategory
    position: int = 0
    is_terminal: bool = False


class StageUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    color: str | None = Field(default=None, max_length=32)
    category: StageCategory | None = None
    position: int | None = None
    is_terminal: bool | None = None


class StageRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    workflow_id: int
    name: str
    color: str
    category: StageCategory
    position: int
    is_terminal: bool


class WorkflowCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str | None = None
    is_default: bool = False
    stages: list[StageCreate] = Field(min_length=1)


class WorkflowUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = None
    is_default: bool | None = None


class WorkflowRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str | None
    is_default: bool
    created_at: datetime
    stages: list[StageRead]


class SectionCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    color: str = Field(default="#3b82f6", max_length=32)
    position: int = 0
    workflow_id: int | None = None


class SectionUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    color: str | None = Field(default=None, max_length=32)
    position: int | None = None
    workflow_id: int | None = None
    is_archived: bool | None = None


class SectionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    color: str
    position: int
    workflow_id: int | None
    is_archived: bool


class TagRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str


class TaskNoteCreate(BaseModel):
    content: str = Field(min_length=1)


class TaskNoteRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    task_id: int
    stage_id: int | None
    stage_name_snapshot: str
    content: str
    created_at: datetime


class TaskEventRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    task_id: int
    event_type: str
    from_stage_name: str | None
    to_stage_name: str
    created_at: datetime


class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    description: str | None = None
    section_id: int
    workflow_id: int | None = None
    priority: PriorityLevel = PriorityLevel.P2
    tags: list[str] = Field(default_factory=list)


class TaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    section_id: int | None = None
    priority: PriorityLevel | None = None
    position: int | None = None
    tags: list[str] | None = None


class TaskStageMove(BaseModel):
    stage_id: int
    note: str | None = Field(default=None, min_length=1)


class TaskRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str | None
    section_id: int
    workflow_id: int
    current_stage_id: int
    priority: PriorityLevel
    position: int
    created_at: datetime
    updated_at: datetime
    completed_at: datetime | None
    tags: list[TagRead]


class TaskDetailRead(TaskRead):
    current_stage: StageRead
    section: SectionRead
    notes: list[TaskNoteRead]
    events: list[TaskEventRead]


class ReportTaskItem(BaseModel):
    id: int
    title: str
    section_name: str
    section_color: str
    stage_name: str
    stage_color: str
    stage_category: StageCategory
    priority: PriorityLevel
    tags: list[str]
    created_at: datetime
    updated_at: datetime
    completed_at: datetime | None
    notes_in_range: list[TaskNoteRead]
    events_in_range: list[TaskEventRead]


class ManagerReportSummary(BaseModel):
    start_date: date
    end_date: date
    section_id: int | None
    total_completed: int
    total_active: int
    total_waiting: int
    total_intake: int
    completed: list[ReportTaskItem]
    active: list[ReportTaskItem]
    waiting: list[ReportTaskItem]
    intake: list[ReportTaskItem]
