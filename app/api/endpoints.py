import logging
import json
import httpx
from time import perf_counter
from typing import List
from fastapi import APIRouter, Depends, UploadFile, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from app.core.database import get_db
from app.models.document import Document, DocumentVersion
from fastapi.responses import StreamingResponse
from app.utils.reporter import generate_docx_report
from app.schemas.document import DocumentCreate, DocumentRead, DocumentVersionRead, DocumentVersionShort, CompareResponse, NewLpaRequest, ChatRequest, ChatResponse
from app.utils.processor import process_document
from app.utils.comparator import get_structural_diff_report
from app.core.config import AI_SERVICE_URL

router = APIRouter(prefix="/documents", tags=["documents"])
logger = logging.getLogger(__name__)


async def _proxy_ai_response(request: Request, url: str, payload: dict) -> StreamingResponse:
    client: httpx.AsyncClient = request.app.state.ai_client
    upstream = None

    try:
        upstream = await client.send(
            client.build_request("POST", url, json=payload),
            stream=True,
        )
        upstream.raise_for_status()
    except (httpx.RequestError, httpx.HTTPStatusError) as e:
        if upstream is not None:
            await upstream.aclose()
        raise HTTPException(status_code=503, detail=f"AI service unavailable: {str(e)}")

    async def iter_upstream():
        try:
            async for chunk in upstream.aiter_bytes():
                yield chunk
        finally:
            await upstream.aclose()

    media_type = upstream.headers.get("content-type", "application/json")
    return StreamingResponse(
        iter_upstream(),
        status_code=upstream.status_code,
        media_type=media_type,
    )

@router.get("/", response_model=List[DocumentRead])
async def get_all_documents(db: AsyncSession = Depends(get_db)):
    """Получить список всех документов с их версиями."""
    result = await db.execute(
        select(Document).options(selectinload(Document.versions))
    )
    return result.scalars().all()

@router.post("/", response_model=DocumentRead)
async def create_document(doc: DocumentCreate, db: AsyncSession = Depends(get_db)):
    """Создать новый пустой документ (контейнер)."""
    db_doc = Document(owner_id=doc.owner_id, name=doc.name)
    db.add(db_doc)
    await db.commit()
    
    # Загружаем документ с подгрузкой связей для корректной сериализации
    result = await db.execute(
        select(Document)
        .where(Document.id == db_doc.id)
        .options(selectinload(Document.versions))
    )
    return result.scalar_one()

@router.get("/{doc_id}/versions/", response_model=List[DocumentVersionRead])
async def get_document_history(doc_id: int, db: AsyncSession = Depends(get_db)):
    """Получить историю всех изменений (версий) конкретного документа."""
    result = await db.execute(
        select(DocumentVersion)
        .where(DocumentVersion.document_id == doc_id)
        .order_by(DocumentVersion.id.asc())
    )
    versions = result.scalars().all()
    if not versions:
        # Проверяем, существует ли хотя бы сам документ
        doc_check = await db.execute(select(Document).where(Document.id == doc_id))
        if not doc_check.scalar_one_or_none():
            raise HTTPException(status_code=404, detail="Document not found")
    return versions

@router.post("/{doc_id}/versions/", response_model=DocumentVersionShort)
async def create_document_version(
    doc_id: int, 
    file: UploadFile, 
    request: Request,
    db: AsyncSession = Depends(get_db)
):
    """Загрузить новую версию файла и сравнить её с предыдущей."""
    started = perf_counter()
    result = await db.execute(select(Document).where(Document.id == doc_id))
    db_doc = result.scalar_one_or_none()
    if not db_doc:
        raise HTTPException(status_code=404, detail="Document not found")

    # Находим последнюю версию
    stmt = select(DocumentVersion).where(DocumentVersion.document_id == doc_id).order_by(DocumentVersion.id.desc()).limit(1)
    result = await db.execute(stmt)
    old_v = result.scalar_one_or_none()

    process_started = perf_counter()
    raw_text, structure = await run_in_threadpool(process_document, file)
    process_time = perf_counter() - process_started
    
    struct_diff = {}
    semantic_diff = {}

    if old_v:
        diff_started = perf_counter()
        struct_diff = await run_in_threadpool(
            get_structural_diff_report,
            old_v.structure or [],
            structure,
        )
        diff_time = perf_counter() - diff_started
        ai_started = perf_counter()
        client: httpx.AsyncClient = request.app.state.ai_client
        try:
            resp = await client.post(
                AI_SERVICE_URL,
                json={
                    "old": old_v.raw_text, 
                    "new": raw_text,
                    "div": json.dumps(struct_diff, ensure_ascii=False)
                },
            )
            resp.raise_for_status()
            semantic_diff = resp.json()
        except (httpx.RequestError, httpx.HTTPStatusError) as e:
            semantic_diff = {"error": f"AI service unavailable: {str(e)}"}
        ai_time = perf_counter() - ai_started
    else:
        diff_time = 0.0
        ai_time = 0.0

    db_version = DocumentVersion(
        document_id=doc_id,
        filename=file.filename,
        raw_text=raw_text,
        structure=structure,
        structural_changes=struct_diff,
        semantic_changes=semantic_diff
    )
    
    db.add(db_version)
    save_started = perf_counter()
    await db.commit()
    await db.refresh(db_version)
    save_time = perf_counter() - save_started
    total_time = perf_counter() - started
    logger.info(
        "create_document_version timings doc_id=%s process=%.3fs diff=%.3fs ai=%.3fs save=%.3fs total=%.3fs",
        doc_id,
        process_time,
        diff_time,
        ai_time,
        save_time,
        total_time,
    )
    return db_version

@router.post("/{doc_id}/compare/", response_model=CompareResponse)
async def compare_file_with_last_version(
    doc_id: int, 
    file: UploadFile, 
    request: Request,
    db: AsyncSession = Depends(get_db)
):
    """Сравнить новый файл с последней версией без сохранения в БД."""
    started = perf_counter()
    result = await db.execute(select(Document).where(Document.id == doc_id))
    db_doc = result.scalar_one_or_none()
    if not db_doc:
        raise HTTPException(status_code=404, detail="Document not found")

    stmt = select(DocumentVersion).where(DocumentVersion.document_id == doc_id).order_by(DocumentVersion.id.desc()).limit(1)
    result = await db.execute(stmt)
    old_v = result.scalar_one_or_none()
    
    if not old_v:
        raise HTTPException(status_code=404, detail="Previous version not found")
        
    process_started = perf_counter()
    raw_text, structure = await run_in_threadpool(process_document, file)
    process_time = perf_counter() - process_started
    diff_started = perf_counter()
    struct_diff = await run_in_threadpool(
        get_structural_diff_report,
        old_v.structure or [],
        structure,
    )
    diff_time = perf_counter() - diff_started
    client: httpx.AsyncClient = request.app.state.ai_client
    
    try:
        ai_started = perf_counter()
        resp = await client.post(
            AI_SERVICE_URL,
            json={
                "old": old_v.raw_text, 
                "new": raw_text,
                "div": json.dumps(struct_diff, ensure_ascii=False)
            },
        )
        resp.raise_for_status()
        data = resp.json()
        ai_time = perf_counter() - ai_started
        
        # Если данные пришли строкой (двойная сериализация), парсим их
        if isinstance(data, str):
            data = json.loads(data)
        
        logger.info(
            "compare_file_with_last_version timings doc_id=%s process=%.3fs diff=%.3fs ai=%.3fs total=%.3fs",
            doc_id,
            process_time,
            diff_time,
            ai_time,
            perf_counter() - started,
        )
        # Убеждаемся, что возвращаем только нужные поля для схемы
        return data
    except (httpx.RequestError, httpx.HTTPStatusError) as e:
        raise HTTPException(status_code=503, detail=f"AI service unavailable: {str(e)}")

@router.post("/add_lpa")
async def add_lpa(data: NewLpaRequest, request: Request):
    """Отправить текст ЛПА на обработку в ИИ-сервис."""
    started = perf_counter()
    url = AI_SERVICE_URL.replace("/drop_json", "/add_lpa")
    response = await _proxy_ai_response(request, url, {"lpa": data.lpa})
    logger.info("add_lpa proxy total=%.3fs", perf_counter() - started)
    return response

@router.post("/chat", response_model=ChatResponse)
async def chat(data: ChatRequest, request: Request):
    """Проксировать сообщение в чат к ИИ-сервису."""
    started = perf_counter()
    url = AI_SERVICE_URL.replace("/drop_json", "/chat")
    response = await _proxy_ai_response(request, url, {"mess": data.mess})
    logger.info("chat proxy total=%.3fs", perf_counter() - started)
    return response

@router.get("/{doc_id}/report/")
async def get_document_report(doc_id: int, db: AsyncSession = Depends(get_db)):
    """Сгенерировать DOCX-отчет на основе изменений в последней версии."""
    # Получаем документ
    doc_result = await db.execute(select(Document).where(Document.id == doc_id))
    db_doc = doc_result.scalar_one_or_none()
    if not db_doc:
        raise HTTPException(status_code=404, detail="Document not found")

    # Получаем последнюю версию, в которой хранятся изменения
    stmt = (
        select(DocumentVersion)
        .where(DocumentVersion.document_id == doc_id)
        .order_by(DocumentVersion.id.desc())
        .limit(1)
    )
    result = await db.execute(stmt)
    last_v = result.scalar_one_or_none()
    
    if not last_v:
        raise HTTPException(status_code=404, detail="No versions found for this document")

    # Генерируем DOCX
    report_stream = await run_in_threadpool(
        generate_docx_report,
        doc_name=db_doc.name,
        struct_diff=last_v.structural_changes or {},
        semantic_diff=last_v.semantic_changes or {}
    )

    import urllib.parse
    safe_filename = urllib.parse.quote(f"Report_{db_doc.name}.docx")
    
    return StreamingResponse(
        report_stream,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{safe_filename}"}
    )
