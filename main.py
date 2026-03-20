import logging
from time import perf_counter

import uvicorn
import httpx
from fastapi import FastAPI
from starlette.middleware.cors import CORSMiddleware
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.database import engine, Base
from app.core.config import AI_REQUEST_TIMEOUT
from app.api.endpoints import router as api_router


class RequestTimingMiddleware:
    def __init__(self, app: ASGIApp):
        self.app = app
        self.logger = logging.getLogger("uvicorn.error")

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        started = perf_counter()
        method = scope.get("method", "UNKNOWN")
        path = scope.get("path", "")
        query_string = scope.get("query_string", b"").decode()
        route = f"{path}?{query_string}" if query_string else path
        status_code = 500
        logged = False
        response_finished = False

        async def send_wrapper(message: Message) -> None:
            nonlocal status_code, logged, response_finished

            if message["type"] == "http.response.start":
                status_code = message["status"]
                headers = list(message.get("headers", []))
                elapsed_ms = (perf_counter() - started) * 1000
                headers.append((b"x-process-time-ms", f"{elapsed_ms:.2f}".encode()))
                message = {**message, "headers": headers}
            elif message["type"] == "http.response.body" and not message.get("more_body", False):
                response_finished = True
                elapsed_ms = (perf_counter() - started) * 1000
                logged = True
                self.logger.info(
                    "%s %s -> %s in %.2f ms",
                    method,
                    route,
                    status_code,
                    elapsed_ms,
                )

            await send(message)

        try:
            await self.app(scope, receive, send_wrapper)
        except Exception:
            elapsed_ms = (perf_counter() - started) * 1000
            logged = True
            self.logger.exception(
                "%s %s -> %s in %.2f ms",
                method,
                route,
                status_code,
                elapsed_ms,
            )
            raise
        finally:
            if not response_finished and not logged:
                elapsed_ms = (perf_counter() - started) * 1000
                self.logger.info(
                    "%s %s -> %s in %.2f ms",
                    method,
                    route,
                    status_code,
                    elapsed_ms,
                )


app = FastAPI(title="Legal Document Manager")
app.add_middleware(RequestTimingMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
@app.on_event("startup")
async def startup():
    app.state.ai_client = httpx.AsyncClient(
        timeout=AI_REQUEST_TIMEOUT,
        trust_env=False,
    )
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

@app.on_event("shutdown")
async def shutdown():
    await app.state.ai_client.aclose()

app.include_router(api_router)

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
