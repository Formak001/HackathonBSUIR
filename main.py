import uvicorn
from fastapi import FastAPI
from app.core.database import engine, Base
from app.api.endpoints import router as api_router

app = FastAPI(title="Legal Document Manager")

@app.on_event("startup")
async def startup():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

app.include_router(api_router)

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
