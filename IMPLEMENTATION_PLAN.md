# Task Centralization & Dynamic Workflow Platform — Implementation Plan

## Goal Description
Centralize all work—one primary **Main Task** alongside dispersed **Side Tasks**—into a single, dynamic, local-first web application. The platform eliminates lost tasks and ensures you can answer status questions immediately at any time by combining:
1. **Configurable Workflows**: User-defined task lifecycles (from receiving a task to marking it done) with customizable stages and rules.
2. **Dynamic Sectioning & Priority**: User-created sections, configurable priority levels (P0–P3), drag-and-drop manual ranking, and tags.
3. **Stage-Scoped History & Search**: Notes written inside a task record the status they were written in (`stage_name_snapshot`), and tasks are searchable by **name** or **ID** (`#1`, `#2`, ...).

---

## 1. How Workflows Are Defined in the Platform

A **Workflow** is a named, reusable pipeline of **Stages** that a task moves through from creation (*received*) to completion (*done*).

Every stage belongs to one of **5 system categories** (`intake`, `ready`, `active`, `waiting`, `done`), so stages can be renamed, reordered, added, or deleted freely while the platform still understands which tasks are active, waiting, or finished.

Default starting workflow:
`Received (intake)` → `Triaged (ready)` → `In Progress (active)` → `Waiting for Response (waiting)` → `Done (done)`

---

## 2. End-to-End Task Lifecycle & Stage-Scoped History

- Each task tracks its own `current_stage_id` independently (many tasks can be in different statuses simultaneously).
- Every note written inside a task records `stage_id` + `stage_name_snapshot` + `created_at` so historical context stays intact even if stages are later renamed or a task revisits a status multiple times.
- Stage transitions are recorded in `task_events`.

---

## 3. Tech Stack

- **Database**: SQLite (`backend/task_platform.db`, gitignored)
- **Backend**: Python 3.14, FastAPI, SQLAlchemy, Pydantic, `uv`, `pytest` + `httpx2`
- **Frontend**: React, TypeScript, Vite, Tailwind CSS v4, `lucide-react`

---

## 4. Phased Execution Plan

| Phase | Scope | Status |
| :--- | :--- | :--- |
| **Phase 1: Core Data Model & Workflow Engine** | SQLite schema, FastAPI CRUD, stage-scoped note snapshots, search by name/ID, `pytest` suite | **Done** (merged to `main`) |
| **Phase 2: Task Capture, Sections & Priority Board** | Quick Capture, Dynamic Sections, Priority badges, Drag-and-Drop ranking, Task Detail drawer with stage-scoped notes | **Done** (on `feat/phase-2-frontend`) |
| **Phase 3: Workflow Configurator UI** | Visual settings page to create/edit workflows and stages dynamically in the browser | **Next** |
| **Phase 4: Search & Manager Report Extraction** | Enhanced search + exportable manager report view (date-range summary of completed & active work) | Pending |
