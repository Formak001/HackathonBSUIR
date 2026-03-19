from pydantic import BaseModel
from typing import List, Optional

class DocumentCreate(BaseModel):
    owner_id: Optional[int] = None

class DocumentVersionRead(BaseModel):
    id: int
    document_id: int
    raw_text: str
    structural_changes: Optional[dict] = None
    semantic_changes: Optional[dict] = None

    class Config:
        from_attributes = True

class DocumentVersionShort(BaseModel):
    id: int
    document_id: int
    raw_text: str

    class Config:
        from_attributes = True

class DocumentRead(BaseModel):
    id: int
    owner_id: Optional[int] = None
    versions: List[DocumentVersionRead] = []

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
    translate: str
    changes: List[SemanticChange]
