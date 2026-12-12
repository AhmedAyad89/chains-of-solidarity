from fastapi.testclient import TestClient

from app import main

client = TestClient(main.app)


def test_health_check_confirms_sqlite(tmp_path) -> None:
    main.DATABASE_PATH = tmp_path / "test.db"

    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "connected"}
    assert main.DATABASE_PATH.exists()
