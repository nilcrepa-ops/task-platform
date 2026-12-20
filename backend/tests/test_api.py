def test_defaults_are_seeded(client):
    workflows = client.get("/workflows").json()
    assert len(workflows) == 1
    assert workflows[0]["is_default"] is True
    assert [s["name"] for s in workflows[0]["stages"]] == [
        "Received",
        "Triaged",
        "In Progress",
        "Waiting for Response",
        "Done",
    ]

    sections = client.get("/sections").json()
    assert [s["name"] for s in sections] == ["Main Task", "Side Tasks"]


def test_task_lifecycle_and_stage_scoped_note_snapshot(client):
    sections = client.get("/sections").json()
    main_section_id = sections[0]["id"]
    stages = client.get("/workflows").json()[0]["stages"]
    in_progress_id = stages[2]["id"]
    waiting_id = stages[3]["id"]
    done_id = stages[4]["id"]

    created = client.post(
        "/tasks",
        json={
            "title": "Migrate auth service",
            "section_id": main_section_id,
            "priority": "P0",
            "tags": ["backend", "auth"],
        },
    )
    assert created.status_code == 201
    task = created.json()
    task_id = task["id"]
    assert task["current_stage"]["name"] == "Received"
    assert [t["name"] for t in task["tags"]] == ["backend", "auth"]

    client.post(f"/tasks/{task_id}/move", json={"stage_id": in_progress_id})
    note_resp = client.post(
        f"/tasks/{task_id}/notes",
        json={"content": "Checked token expiry logic"},
    )
    assert note_resp.status_code == 201
    assert note_resp.json()["stage_name_snapshot"] == "In Progress"

    move_waiting = client.post(
        f"/tasks/{task_id}/move",
        json={"stage_id": waiting_id, "note": "Asked Alex for OAuth client secret"},
    )
    assert move_waiting.status_code == 200

    rename_stage = client.patch(
        f"/stages/{in_progress_id}", json={"name": "Active Work"}
    )
    assert rename_stage.status_code == 200

    detail = client.get(f"/tasks/{task_id}").json()
    assert [n["stage_name_snapshot"] for n in detail["notes"]] == [
        "In Progress",
        "Waiting for Response",
    ]
    assert len(detail["events"]) == 3

    done_resp = client.post(f"/tasks/{task_id}/move", json={"stage_id": done_id})
    assert done_resp.status_code == 200
    assert done_resp.json()["completed_at"] is not None


def test_search_by_name_or_id(client):
    sections = client.get("/sections").json()
    side_section_id = sections[1]["id"]

    t1 = client.post(
        "/tasks", json={"title": "Fix billing webhook", "section_id": side_section_id}
    ).json()
    t2 = client.post(
        "/tasks", json={"title": "Prepare Q4 slides", "section_id": side_section_id}
    ).json()

    by_id = client.get(f"/tasks?q={t1['id']}").json()
    assert [t["id"] for t in by_id] == [t1["id"]]

    by_hash_id = client.get(f"/tasks?q=%23{t2['id']}").json()
    assert [t["id"] for t in by_hash_id] == [t2["id"]]

    by_name = client.get("/tasks?q=billing").json()
    assert [t["id"] for t in by_name] == [t1["id"]]


def test_cannot_delete_stage_in_use_and_fail_fast_404(client):
    sections = client.get("/sections").json()
    stages = client.get("/workflows").json()[0]["stages"]
    received_id = stages[0]["id"]

    client.post(
        "/tasks", json={"title": "Order office monitors", "section_id": sections[1]["id"]}
    )

    delete_in_use = client.delete(f"/stages/{received_id}")
    assert delete_in_use.status_code == 409

    missing_section = client.patch("/sections/9999", json={"name": "Main Task"})
    assert missing_section.status_code == 404


def test_workflow_configurator_crud_and_last_stage_guard(client):
    created = client.post(
        "/workflows",
        json={
            "name": "Engineering Sprint",
            "description": "Code review & deploy pipeline",
            "is_default": True,
            "stages": [
                {"name": "Backlog", "color": "#64748b", "category": "intake", "position": 0},
                {"name": "Shipped", "color": "#10b981", "category": "done", "position": 1, "is_terminal": True},
            ],
        },
    )
    assert created.status_code == 201
    wf = created.json()
    assert wf["is_default"] is True
    assert [s["name"] for s in wf["stages"]] == ["Backlog", "Shipped"]

    all_wfs = client.get("/workflows").json()
    default_wfs = [w for w in all_wfs if w["is_default"]]
    assert len(default_wfs) == 1
    assert default_wfs[0]["id"] == wf["id"]

    added = client.post(
        f"/workflows/{wf['id']}/stages",
        json={"name": "In Review", "color": "#6366f1", "category": "active", "position": 1},
    )
    assert added.status_code == 201
    review_stage = added.json()

    # Reorder Shipped to position 2 and update workflow metadata
    assert client.patch(f"/stages/{wf['stages'][1]['id']}", json={"position": 2}).status_code == 200
    updated_wf = client.patch(
        f"/workflows/{wf['id']}",
        json={"name": "Eng Pipeline", "description": "Updated"},
    )
    assert updated_wf.status_code == 200
    assert [s["name"] for s in updated_wf.json()["stages"]] == [
        "Backlog",
        "In Review",
        "Shipped",
    ]

    # Delete two stages, then verify deleting the last remaining stage is blocked (409)
    assert client.delete(f"/stages/{review_stage['id']}").status_code == 204
    assert client.delete(f"/stages/{wf['stages'][1]['id']}").status_code == 204
    last_delete = client.delete(f"/stages/{wf['stages'][0]['id']}")
    assert last_delete.status_code == 409
