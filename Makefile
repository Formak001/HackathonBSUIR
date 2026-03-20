SHELL := /bin/bash

.DEFAULT_GOAL := help

UV ?= uv
ENV_FILE ?= .env
ENV_EXAMPLE ?= .env.example

APP_HOST ?= 0.0.0.0
APP_PORT ?= 8000

DB_CONTAINER ?= legal-docs-db
DB_NETWORK_MODE ?= host
POSTGRES_IMAGE ?= postgres:16
POSTGRES_USER ?= postgres
POSTGRES_PASSWORD ?= postgres
POSTGRES_DB ?= postgres
POSTGRES_PORT ?= 5432

.PHONY: help env sync run dev db-up db-recreate db-stop db-down db-logs db-psql

help:
	@printf "Available targets:\n"
	@printf "  make env      Create .env from .env.example if it is missing\n"
	@printf "  make sync     Install Python dependencies with uv\n"
	@printf "  make run      Run the FastAPI app locally\n"
	@printf "  make dev      Start Postgres in Docker, wait for it, then run the app\n"
	@printf "  make db-up    Create or start the Postgres Docker container\n"
	@printf "  make db-recreate  Recreate the Postgres container with the current settings\n"
	@printf "  make db-stop  Stop the Postgres Docker container\n"
	@printf "  make db-down  Remove the Postgres Docker container\n"
	@printf "  make db-logs  Tail Postgres container logs\n"
	@printf "  make db-psql  Open a psql shell inside the Postgres container\n"

env:
	@if [ -f "$(ENV_FILE)" ]; then \
		echo "$(ENV_FILE) already exists"; \
	else \
		cp "$(ENV_EXAMPLE)" "$(ENV_FILE)"; \
		echo "Created $(ENV_FILE) from $(ENV_EXAMPLE)"; \
	fi

sync: env
	$(UV) sync

run: sync
	$(UV) run uvicorn main:app --host $(APP_HOST) --port $(APP_PORT) --reload

db-up:
	@if docker ps -a --format '{{.Names}}' | grep -qx '$(DB_CONTAINER)'; then \
		existing_mode=$$(docker inspect $(DB_CONTAINER) --format '{{.HostConfig.NetworkMode}}'); \
		if [ "$$existing_mode" != "$(DB_NETWORK_MODE)" ]; then \
			echo "Container $(DB_CONTAINER) uses network mode '$$existing_mode', but this project expects '$(DB_NETWORK_MODE)'."; \
			echo "Run 'make db-recreate' once to recreate it with the new settings."; \
			exit 1; \
		fi; \
		echo "Starting existing Postgres container $(DB_CONTAINER)"; \
		docker start $(DB_CONTAINER); \
	else \
		echo "Creating Postgres container $(DB_CONTAINER)"; \
		if [ "$(DB_NETWORK_MODE)" = "host" ]; then \
			docker run -d \
				--name $(DB_CONTAINER) \
				--network host \
				-e POSTGRES_USER=$(POSTGRES_USER) \
				-e POSTGRES_PASSWORD=$(POSTGRES_PASSWORD) \
				-e POSTGRES_DB=$(POSTGRES_DB) \
				$(POSTGRES_IMAGE) \
				-c port=$(POSTGRES_PORT); \
		else \
			docker run -d \
				--name $(DB_CONTAINER) \
				-e POSTGRES_USER=$(POSTGRES_USER) \
				-e POSTGRES_PASSWORD=$(POSTGRES_PASSWORD) \
				-e POSTGRES_DB=$(POSTGRES_DB) \
				-p $(POSTGRES_PORT):5432 \
				$(POSTGRES_IMAGE); \
		fi; \
	fi

db-recreate:
	@if docker ps -a --format '{{.Names}}' | grep -qx '$(DB_CONTAINER)'; then \
		echo "Removing existing Postgres container $(DB_CONTAINER)"; \
		docker rm -f $(DB_CONTAINER); \
	fi
	@$(MAKE) db-up

db-stop:
	@docker stop $(DB_CONTAINER)

db-down:
	@docker rm -f $(DB_CONTAINER)

db-logs:
	@docker logs -f $(DB_CONTAINER)

db-psql:
	@docker exec -it $(DB_CONTAINER) psql -U $(POSTGRES_USER) -d $(POSTGRES_DB)

dev: db-up sync
	@echo "Waiting for Postgres to accept connections..."
	@until docker exec $(DB_CONTAINER) pg_isready -h 127.0.0.1 -p $(POSTGRES_PORT) -U $(POSTGRES_USER) -d $(POSTGRES_DB) >/dev/null 2>&1; do \
		sleep 1; \
	done
	$(UV) run uvicorn main:app --host $(APP_HOST) --port $(APP_PORT) --reload
