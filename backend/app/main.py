from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from app.api import (
    catalog,
    interview,
    meta,
    playground,
    problems,
    profile,
    quiz,
    tutor,
)
from app.config import Settings
from app.content.registry import ContentRegistry, load_content, validate_technique_projects
from app.db.session import create_engine, init_db, session_factory
from app.playground.loader import PlaygroundRegistry, load_playground
from app.services.tutor_providers import build_provider


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        engine = create_engine(settings.db_path)
        await init_db(settings.db_path, engine=engine)
        app.state.settings = settings
        content_registry = ContentRegistry(load_content(settings.content_dir))
        playground_registry = PlaygroundRegistry(
            load_playground(settings.content_dir / "playground")
        )
        validate_technique_projects(
            content_registry.bundle,
            {project.meta.slug for project in playground_registry.projects()},
        )
        app.state.content = content_registry
        app.state.playground = playground_registry
        app.state.timezone = settings.tz
        app.state.engine = engine
        app.state.session_factory = session_factory(settings.db_path, engine=engine)
        app.state.tutor_provider = build_provider(settings)
        try:
            yield
        finally:
            await engine.dispose()

    app = FastAPI(
        title="DSA Academy",
        version=settings.app_version,
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.cors_origin],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.include_router(meta.router)
    app.include_router(catalog.router)
    app.include_router(problems.router)
    app.include_router(profile.router)
    app.include_router(quiz.router)
    app.include_router(tutor.router)
    app.include_router(interview.router)
    app.include_router(playground.router)

    dist = settings.frontend_dist
    if dist is not None and (dist / "index.html").is_file():
        root = dist.resolve()

        @app.get("/{full_path:path}")
        async def serve_frontend(full_path: str) -> FileResponse:
            if full_path.startswith("api/"):
                raise HTTPException(status_code=404, detail="Not found")
            candidate = (
                (dist / full_path).resolve() if full_path else root
            )
            if (
                full_path
                and candidate.is_file()
                and candidate.is_relative_to(root)
            ):
                return FileResponse(candidate)
            return FileResponse(dist / "index.html")

    return app


app = create_app()
