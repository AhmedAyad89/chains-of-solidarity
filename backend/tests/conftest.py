from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from app import main


@pytest.fixture()
def client(tmp_path, monkeypatch) -> Iterator[TestClient]:
    """Give every test a fresh database and run the application's lifespan."""
    monkeypatch.setattr(main, "DATABASE_PATH", tmp_path / "chains-test.db")
    with TestClient(main.app) as test_client:
        yield test_client
