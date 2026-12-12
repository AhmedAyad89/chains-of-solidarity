"""Small sqlite3 helpers; every operation owns and closes its connection."""

import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

from app.reference import CATEGORIES, CATEGORY_IDS

SCHEMA_PATH = Path(__file__).with_name("schema.sql")


@contextmanager
def connect(database_path: Path) -> Iterator[sqlite3.Connection]:
    database_path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(database_path)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    try:
        yield connection
    finally:
        connection.close()


def initialize_database(database_path: Path) -> None:
    """Create the schema and seed reference data, safely on every startup."""
    with connect(database_path) as connection:
        connection.executescript(SCHEMA_PATH.read_text(encoding="utf-8"))
        _sync_categories(connection)
        connection.commit()


def _sync_categories(connection: sqlite3.Connection) -> None:
    """Make the categories table match reference.CATEGORIES, dropping retired ones."""
    columns = {row["name"] for row in connection.execute("PRAGMA table_info(categories)")}
    if "description" not in columns:
        connection.execute(
            "ALTER TABLE categories ADD COLUMN description TEXT NOT NULL DEFAULT ''"
        )
    placeholders = ",".join("?" for _ in CATEGORY_IDS)
    connection.execute(
        f"DELETE FROM event_categories WHERE category_id NOT IN ({placeholders})",
        CATEGORY_IDS,
    )
    connection.execute(
        f"DELETE FROM categories WHERE id NOT IN ({placeholders})", CATEGORY_IDS
    )
    connection.executemany(
        """
        INSERT INTO categories (id, label, description)
        VALUES (:id, :label, :description)
        ON CONFLICT(id) DO UPDATE SET
            label = excluded.label, description = excluded.description
        """,
        CATEGORIES,
    )
