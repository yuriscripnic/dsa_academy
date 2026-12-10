.PHONY: install dev-backend dev-frontend test validate-content build check

install:
	cd backend && uv sync
	cd frontend && npm install

dev-backend:
	cd backend && .venv/bin/uvicorn app.main:app --reload --port 8000 --host 127.0.0.1

dev-frontend:
	cd frontend && npm run dev

test:
	cd backend && .venv/bin/pytest -q
	cd frontend && npm run test

validate-content:
	cd backend && .venv/bin/python -m app.content.validate

build:
	cd frontend && npm run build

check:
	cd backend && .venv/bin/ruff check .
	cd backend && .venv/bin/mypy app
	cd backend && .venv/bin/pytest -q
	cd frontend && npm run lint
	cd frontend && npm run typecheck
	cd frontend && npm run test
