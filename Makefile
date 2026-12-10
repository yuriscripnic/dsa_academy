.PHONY: install dev-backend dev-frontend test validate-content

install:
	cd backend && uv sync

dev-backend:
	cd backend && .venv/bin/uvicorn app.main:app --reload --port 8000 --host 127.0.0.1

dev-frontend:
	cd frontend && npm run dev

test:
	cd backend && .venv/bin/pytest

validate-content:
	cd backend && .venv/bin/python -m app.content.validate
