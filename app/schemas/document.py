import datetime
from pydantic import BaseModel
from typing import List, Optional

class DocumentCreate(BaseModel):
    owner_id: Optional[int] = None
    name: Optional[str] = "Untitled Document"

class DocumentVersionRead(BaseModel):
    id: int
    document_id: int
    filename: str
    structural_changes: Optional[dict] = None
    semantic_changes: Optional[dict] = None
    created_at: datetime.datetime

    class Config:
        from_attributes = True

class DocumentVersionShort(BaseModel):
    id: int
    document_id: int
    filename: str
    created_at: datetime.datetime

    class Config:
        from_attributes = True

class DocumentRead(BaseModel):
    id: int
    owner_id: Optional[int] = None
    name: str
    created_at: datetime.datetime
    versions: List[DocumentVersionShort] = []

    class Config:
        from_attributes = True

class SemanticChange(BaseModel):
    old: str
    new: str
    type: str
    comment: str

class CompareResponse(BaseModel):
    comment: str
    links: str
    changes: List[SemanticChange]

class NewLpaRequest(BaseModel):
    lpa: str

class ChatRequest(BaseModel):
    mess: str

class ChatResponse(BaseModel):
    ans: str


class DocReportRequest(BaseModel):
    doc: str


class DocReportDetail(BaseModel):
    part: str
    comment: str
    type: str


class DocReportResponse(BaseModel):
    comment: str
    details: List[DocReportDetail]
