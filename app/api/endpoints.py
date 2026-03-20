import logging
import json
import httpx
from time import perf_counter
from typing import Any, List
from fastapi import APIRouter, Depends, UploadFile, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from pydantic import ValidationError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from app.core.database import get_db
from app.models.document import Document, DocumentVersion
from fastapi.responses import JSONResponse, Response, StreamingResponse
from app.utils.reporter import generate_docx_report
from app.schemas.document import (
    ChatRequest,
    ChatResponse,
    CompareResponse,
    DocReportRequest,
    DocReportResponse,
    DocumentCreate,
    DocumentRead,
    DocumentVersionRead,
    DocumentVersionShort,
    NewLpaRequest,
)
from app.utils.processor import process_document
from app.utils.comparator import get_structural_diff_report
from app.core.config import AI_ADD_LPA_URL, AI_CHAT_URL, AI_DOC_REPORT_URL, AI_DROP_JSON_URL

router = APIRouter(prefix="/documents", tags=["documents"])
logger = logging.getLogger(__name__)


def _normalize_semantic_diff(data: dict | str) -> dict:
    if isinstance(data, str):
        data = json.loads(data)

    if isinstance(data, dict):
        normalized = dict(data)
        normalized.pop("translate", None)
        return CompareResponse.model_validate(normalized).model_dump()

    raise ValueError("AI service returned unsupported payload")


def _stringify_error_detail(detail: Any) -> str:
    if isinstance(detail, str):
        return detail
    return json.dumps(detail, ensure_ascii=False)


def _build_upstream_http_exception(response: httpx.Response) -> HTTPException:
    try:
        detail: Any = response.json()
    except ValueError:
        detail = response.text or response.reason_phrase

    if response.status_code == 422:
        message = "AI service rejected payload that does not match openapi.json"
        return HTTPException(status_code=502, detail=f"{message}: {_stringify_error_detail(detail)}")

    status_code = 503 if response.status_code >= 500 else 502
    return HTTPException(
        status_code=status_code,
        detail=f"AI service error {response.status_code}: {_stringify_error_detail(detail)}",
    )


async def _post_ai(request: Request, url: str, payload: dict) -> httpx.Response:
    client: httpx.AsyncClient = request.app.state.ai_client

    try:
        response = await client.post(url, json=payload)
        response.raise_for_status()
        return response
    except httpx.RequestError as exc:
        raise HTTPException(status_code=503, detail=f"AI service unavailable: {str(exc)}") from exc
    except httpx.HTTPStatusError as exc:
        raise _build_upstream_http_exception(exc.response) from exc


async def _request_semantic_diff(
    request: Request,
    old_text: str,
    new_text: str,
    struct_diff: dict,
) -> dict:
    response = await _post_ai(
        request,
        AI_DROP_JSON_URL,
        {
            "old": old_text,
            "new": new_text,
            "div": json.dumps(struct_diff, ensure_ascii=False),
        },
    )

    try:
        return _normalize_semantic_diff(response.json())
    except (json.JSONDecodeError, ValidationError, ValueError) as exc:
        raise HTTPException(
            status_code=502,
            detail=f"AI service returned payload that does not match openapi.json: {str(exc)}",
        ) from exc


def _build_proxy_response(response: httpx.Response) -> Response:
    content_type = response.headers.get("content-type", "")
    if "application/json" in content_type:
        try:
            return JSONResponse(content=response.json(), status_code=response.status_code)
        except ValueError:
            pass

    return Response(
        content=response.content,
        status_code=response.status_code,
        media_type=content_type or None,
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
        try:
            semantic_diff = await _request_semantic_diff(
                request,
                old_v.raw_text,
                raw_text,
                struct_diff,
            )
        except HTTPException as exc:
            semantic_diff = {"error": _stringify_error_detail(exc.detail)}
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

    ai_started = perf_counter()
    data = await _request_semantic_diff(
        request,
        old_v.raw_text,
        raw_text,
        struct_diff,
    )
    ai_time = perf_counter() - ai_started

    logger.info(
        "compare_file_with_last_version timings doc_id=%s process=%.3fs diff=%.3fs ai=%.3fs total=%.3fs",
        doc_id,
        process_time,
        diff_time,
        ai_time,
        perf_counter() - started,
    )
    return data

@router.post("/add_lpa")
async def add_lpa(data: NewLpaRequest, request: Request):
    """Отправить текст ЛПА на обработку в ИИ-сервис."""
    started = perf_counter()
    response = await _post_ai(request, AI_ADD_LPA_URL, {"lpa": data.lpa})
    logger.info("add_lpa proxy total=%.3fs", perf_counter() - started)
    return _build_proxy_response(response)

@router.post("/chat", response_model=ChatResponse)
async def chat(data: ChatRequest, request: Request):
    """Проксировать сообщение в чат к ИИ-сервису."""
    started = perf_counter()
    response = await _post_ai(request, AI_CHAT_URL, {"mess": data.mess})
    logger.info("chat proxy total=%.3fs", perf_counter() - started)
    try:
        return ChatResponse.model_validate(response.json())
    except (ValueError, ValidationError) as exc:
        raise HTTPException(
            status_code=502,
            detail=f"AI chat response does not match openapi.json: {str(exc)}",
        ) from exc

@router.post("/doc_report", response_model=DocReportResponse)
async def doc_report(data: DocReportRequest, request: Request):
    """Проксировать запрос на анализ документа к ИИ-сервису."""
    started = perf_counter()
    response = await _post_ai(request, AI_DOC_REPORT_URL, {"doc": data.doc})
    logger.info("doc_report proxy total=%.3fs", perf_counter() - started)
    try:
        return DocReportResponse.model_validate(response.json())
    except (ValueError, ValidationError) as exc:
        raise HTTPException(
            status_code=502,
            detail=f"AI doc_report response does not match openapi.json: {str(exc)}",
        ) from exc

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
