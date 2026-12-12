# List available commands.
default:
    @just --list

# Install frontend and backend dependencies.
setup:
    cd frontend && npm install
    cd backend && uv sync

# Run both servers together and allow connections from the local Wi-Fi network.
[parallel]
dev: backend frontend lan-url

# Run FastAPI on all network interfaces.
backend:
    cd backend && uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Run Vite on all network interfaces.
frontend:
    cd frontend && npm run dev

# Print the URLs for this computer and other devices on the same Wi-Fi network.
lan-url:
    #!/bin/sh
    ip=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)
    printf '\nThis computer:   http://localhost:5173\n'
    if [ -n "$ip" ]; then
        printf 'Other laptops:   http://%s:5173\n\n' "$ip"
    else
        printf 'Find this computer’s Wi-Fi IP in System Settings > Wi-Fi.\n\n'
    fi

# Build the frontend and run backend tests.
check:
    cd frontend && npm run build
    cd backend && uv run pytest
