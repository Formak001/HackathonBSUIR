UV_CACHE_DIR := .uv-cache
UV := UV_CACHE_DIR=$(UV_CACHE_DIR) uv
APP := main:app
HOST ?= 127.0.0.1
PORT ?= 8001

.PHONY: help init-env install run dev

help:
	@printf "Available targets:\n"
	@printf "  make init-env  - create a .env file template if missing\n"
	@printf "  make install   - install project dependencies with uv\n"
	@printf "  make run       - start the FastAPI app with reload\n"
	@printf "  make dev       - alias for make run\n"

init-env:
	@if [ ! -f .env ]; then \
		printf 'OPENAI_API_KEY=your_key_here\n' > .env; \
		printf "Created .env template. Fill in OPENAI_API_KEY before using AI endpoints.\n"; \
	else \
		printf ".env already exists\n"; \
	fi

install:
	@$(UV) sync

run:
	@if [ ! -f .env ]; then \
		printf ".env is missing. Run 'make init-env' first.\n" >&2; \
		exit 1; \
	fi
	@$(UV) run uvicorn $(APP) --reload --host $(HOST) --port $(PORT)

dev: run
