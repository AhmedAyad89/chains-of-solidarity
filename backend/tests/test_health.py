from fastapi.testclient import TestClient

from app import main


def test_health_check_confirms_sqlite(client: TestClient) -> None:
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "connected"}
    assert main.DATABASE_PATH.exists()
