from pathlib import Path

import pytest
from sqlalchemy import func, select

from app.config import Settings
from app.content.registry import ContentRegistry, load_content
from app.db.models import PlaygroundTutorMessage
from app.db.session import init_db, session_factory
from app.playground.loader import PlaygroundRegistry, load_playground
from app.services.playground import PlaygroundService
from app.services.playground_tutor import (
    PlaygroundTutorService,
    build_playground_context,
)
from app.services.tutor_prompts import render_playground_system_prompt

ROOT = Path(__file__).resolve().parents[2]


class FakeProvider:
    def __init__(self) -> None:
        self.calls: list[tuple[str, list[dict[str, str]]]] = []

    async def stream(self, system, messages):
        self.calls.append((system, messages))
        yield "Think about "
        yield "the heap."


@pytest.fixture
async def setup(tmp_path):
    db = tmp_path / "db.sqlite"
    await init_db(db)
    registry = PlaygroundRegistry(load_playground(ROOT / "content" / "playground"))
    settings = Settings(_env_file=None)
    return db, registry, settings


async def collect(service, *args):
    return [event async for event in service.stream(*args)]


async def count_messages(session, project_slug, stage_slug=None):
    query = select(func.count()).select_from(PlaygroundTutorMessage).where(
        PlaygroundTutorMessage.project_slug == project_slug
    )
    if stage_slug is not None:
        query = query.where(PlaygroundTutorMessage.stage_slug == stage_slug)
    return int((await session.execute(query)).scalar_one())


async def test_stream_persists_user_and_assistant_messages(setup):
    db, registry, _settings = setup
    provider = FakeProvider()
    async with session_factory(db)() as session:
        service = PlaygroundTutorService(session, registry, provider)
        events = await collect(
            service,
            "route-planner",
            "bfs",
            "def bfs(graph, start):\n    return []",
            "Why is my order wrong?",
            "city-center",
        )
        assert events == [
            {"type": "delta", "text": "Think about "},
            {"type": "delta", "text": "the heap."},
            {"type": "done"},
        ]
        rows = (
            await session.execute(
                select(PlaygroundTutorMessage)
                .where(
                    PlaygroundTutorMessage.project_slug == "route-planner",
                    PlaygroundTutorMessage.stage_slug == "bfs",
                )
                .order_by(PlaygroundTutorMessage.id)
            )
        ).scalars().all()
        assert [(row.role, row.content) for row in rows] == [
            ("user", "Why is my order wrong?"),
            ("assistant", "Think about the heap."),
        ]


async def test_context_hides_hidden_data_and_reference(setup):
    db, registry, settings = setup
    stage = registry.stage("route-planner", "bfs")
    provider = FakeProvider()
    async with session_factory(db)() as session:
        service = PlaygroundTutorService(session, registry, provider)
        await collect(
            service,
            "route-planner",
            "bfs",
            "STUDENT-CODE",
            "Why is my order wrong?",
            "city-center",
        )
        system = provider.calls[0][0]
        assert "Breadth-first search" in system
        assert stage.meta.objective.strip().splitlines()[0] in system
        assert "city-center" in system
        assert "STUDENT-CODE" in system
        assert '"Z"' not in system
        assert "start-missing" not in system
        assert "empty-graph" not in system
        assert stage.reference_code not in system

        playground_service = PlaygroundService(session, registry, settings)
        for level in (1, 2, 3, 4, 5):
            await playground_service.reveal_hint("route-planner", "bfs", level)

        await collect(
            service,
            "route-planner",
            "bfs",
            "STUDENT-CODE",
            "Thanks.",
            "city-center",
        )
        assert stage.reference_code in provider.calls[1][0]


async def test_history_is_scoped_to_stage(setup):
    db, registry, _settings = setup
    provider = FakeProvider()
    async with session_factory(db)() as session:
        service = PlaygroundTutorService(session, registry, provider)
        await collect(service, "route-planner", "bfs", "code", "bfs question")
        await collect(service, "route-planner", "dfs", "code", "dfs question")
        system, messages = provider.calls[-1]
        assert "Depth-first search" in system
        assert messages == [{"role": "user", "content": "dfs question"}]


async def test_history_method_scoped_and_ordered(setup):
    db, registry, _settings = setup
    provider = FakeProvider()
    async with session_factory(db)() as session:
        service = PlaygroundTutorService(session, registry, provider)
        await collect(service, "route-planner", "bfs", "code", "first bfs")
        await collect(service, "route-planner", "dfs", "code", "dfs only")
        await collect(service, "route-planner", "bfs", "code", "second bfs")

        bfs_rows = await service.history("route-planner", "bfs")
        assert [(row.role, row.content) for row in bfs_rows] == [
            ("user", "first bfs"),
            ("assistant", "Think about the heap."),
            ("user", "second bfs"),
            ("assistant", "Think about the heap."),
        ]
        assert [row.id for row in bfs_rows] == sorted(
            row.id for row in bfs_rows
        )
        assert all(row.created_at is not None for row in bfs_rows)

        dfs_rows = await service.history("route-planner", "dfs")
        assert [(row.role, row.content) for row in dfs_rows] == [
            ("user", "dfs only"),
            ("assistant", "Think about the heap."),
        ]
        assert await service.history("route-planner", "unknown") == []


async def test_clear_deletes_stage_messages(setup):
    db, registry, _settings = setup
    provider = FakeProvider()
    async with session_factory(db)() as session:
        service = PlaygroundTutorService(session, registry, provider)
        await collect(service, "route-planner", "bfs", "code", "bfs question")
        await collect(service, "route-planner", "dfs", "code", "dfs question")
        assert await count_messages(session, "route-planner", "bfs") == 2
        assert await count_messages(session, "route-planner", "dfs") == 2

        await service.clear("route-planner", "bfs")
        assert await count_messages(session, "route-planner", "bfs") == 0
        assert await count_messages(session, "route-planner", "dfs") == 2


async def test_unknown_scenario_raises_keyerror(setup):
    db, registry, _settings = setup
    provider = FakeProvider()
    async with session_factory(db)() as session:
        service = PlaygroundTutorService(session, registry, provider)
        with pytest.raises(KeyError):
            await collect(
                service,
                "route-planner",
                "bfs",
                "code",
                "question",
                "does-not-exist",
            )
        assert await count_messages(session, "route-planner") == 0


async def test_stream_includes_project_technique_context(setup):
    db, registry, _settings = setup
    content = ContentRegistry(load_content(ROOT / "content"))
    provider = FakeProvider()
    async with session_factory(db)() as session:
        service = PlaygroundTutorService(
            session, registry, provider, techniques=content.techniques()
        )
        await collect(
            service,
            "route-planner",
            "bfs",
            "STUDENT-CODE",
            "How does a heap help with shortest paths?",
            "city-center",
        )
    system = provider.calls[0][0]
    assert "### Dijkstra with a lazy heap" in system
    assert "## Other techniques you can mention" in system


def test_prompt_carries_playground_guardrails():
    registry = PlaygroundRegistry(load_playground(ROOT / "content" / "playground"))
    project = registry.project("route-planner")
    stage = registry.stage("route-planner", "bfs")
    context = build_playground_context(
        project, stage, 0, "code", None, None, [], 6000
    )
    assert "Ask at most one question at a time" in context.system
    assert "Do not limit reply length" in context.system
    assert "not authoritative" in context.system
    assert "No attempts yet." in context.system
    assert "No scenario selected yet." in context.system


def test_playground_prompt_includes_project_techniques_and_other_index():
    bundle = load_content(ROOT / "content")
    registry = PlaygroundRegistry(load_playground(ROOT / "content" / "playground"))
    project = registry.project("route-planner")
    stage = registry.stage("route-planner", "bfs")
    system = render_playground_system_prompt(
        project_title=project.meta.title,
        domain=project.meta.domain,
        stage=stage,
        max_hint_level=0,
        code="STUDENT-CODE",
        attempts=None,
        scenario_summary=None,
        techniques=list(bundle.techniques.values()),
    )
    assert "# Code techniques you can teach" in system
    assert "### Dijkstra with a lazy heap" in system
    assert "## Other techniques you can mention" in system
    assert "- Boyer-Moore majority vote —" in system
    assert system.index("# Code techniques you can teach") < system.index(
        "# Student's current code"
    )
    assert stage.reference_code not in system


def test_playground_techniques_fit_context_budget():
    bundle = load_content(ROOT / "content")
    registry = PlaygroundRegistry(load_playground(ROOT / "content" / "playground"))
    techniques = list(bundle.techniques.values())
    for project in registry.projects():
        for stage in project.stages:
            system = render_playground_system_prompt(
                project_title=project.meta.title,
                domain=project.meta.domain,
                stage=stage,
                max_hint_level=5,
                code="x" * 4000,
                attempts=None,
                scenario_summary=None,
                techniques=techniques,
            )[: 6000 * 4]
            label = f"{project.meta.slug}/{stage.meta.slug}"
            assert "# Code techniques you can teach" in system, label
            assert stage.reference_code in system, label
