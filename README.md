# Chains of Solidarity

A local-first hackathon demo for a visual, queryable, source-backed record of dispossession, occupation, and institutional complicity.

## Prerequisites

- Node.js 18+ and npm
- Python 3.11+
- [uv](https://docs.astral.sh/uv/) for the Python environment
- [just](https://just.systems/) to run the development commands (`brew install just` on macOS)

Vite is pinned to v6 to support Node 18. SQLite is included with Python, and the initial map needs no API key.

## Install

```sh
just setup
```

## Run locally and share on Wi-Fi

```sh
just dev
```

This starts FastAPI and Vite together. Press `Ctrl+C` to stop them. Open <http://localhost:5173> on this computer; API documentation is at <http://localhost:8000/docs>.

Other laptops on the same Wi-Fi can open the **Other laptops** URL printed by the command. To print it without starting the servers:

```sh
just lan-url
# Example: http://10.10.128.9:5173
```

No router port forwarding is needed. Both servers bind to `0.0.0.0`, while Vite continues to proxy `/api` requests to the backend on this computer. If another laptop cannot connect:

- Check that both devices are on the same Wi-Fi network.
- Allow incoming connections for Node and Python if macOS Firewall asks.
- Disable any VPN or firewall rule blocking local connections.
- Check whether the Wi-Fi network enables client/device isolation, which prevents laptops from reaching each other.

Binding to `0.0.0.0` exposes the demo and API to the local network, so use a trusted Wi-Fi network. No internet exposure or router configuration is required.

To run the services separately instead:

```sh
just backend
just frontend
```

The SQLite database is created at `backend/chains.db` when the health check runs. Set the `DATABASE_PATH` environment variable to use another location.

## Verify

```sh
just check
```

## Project layout

```text
frontend/          React, Tailwind, shadcn/ui, MapLibre
backend/app/       FastAPI application
backend/tests/     API tests
AGENTS.md          Product, trust, and hackathon working context
```
