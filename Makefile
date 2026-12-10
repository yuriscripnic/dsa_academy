.PHONY: install dev-backend dev-frontend test

install:
	cd backend && uv sync

dev-backend:
	cd backend && uv run uvicorn app.main:app --reload --port 8000 --host 127.0.0.1

dev-frontend:
	cd frontend && npm run dev

test:
	cd backend && uv run pytest
