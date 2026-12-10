from pathlib import Path

from sqlalchemy import event
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import NullPool

from app.db import models as _models  # noqa: F401  (register tables)
from app.db.base import Base


def create_engine(db_path: Path) -> AsyncEngine:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_async_engine(
        f"sqlite+aiosqlite:///{db_path}", poolclass=NullPool
    )

    @event.listens_for(engine.sync_engine, "connect")
    def _set_sqlite_pragmas(dbapi_connection, _connection_record) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    return engine


async def init_db(db_path: Path, engine: AsyncEngine | None = None) -> None:
    own_engine = engine is None
    engine = engine or create_engine(db_path)
    try:
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
    finally:
        if own_engine:
            await engine.dispose()


def session_factory(
    db_path: Path, engine: AsyncEngine | None = None
) -> async_sessionmaker[AsyncSession]:
    return async_sessionmaker(
        engine or create_engine(db_path), expire_on_commit=False
    )
