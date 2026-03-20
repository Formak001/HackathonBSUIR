import datetime
from typing import List, Optional
from sqlalchemy import ForeignKey, Integer, Text, JSON, String, DateTime
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base

class Document(Base):
    __tablename__ = "documents"

    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    name: Mapped[str] = mapped_column(String, nullable=False, default="Untitled Document")
    created_at: Mapped[datetime.datetime] = mapped_column(DateTime, default=datetime.datetime.utcnow)

    versions: Mapped[List["DocumentVersion"]] = relationship(
        back_populates="document", cascade="all, delete-orphan"
    )

class DocumentVersion(Base):
    __tablename__ = "document_versions"

    id: Mapped[int] = mapped_column(primary_key=True)
    document_id: Mapped[int] = mapped_column(ForeignKey("documents.id"))
    
    filename: Mapped[str] = mapped_column(String, nullable=False, default="unknown.pdf")
    raw_text: Mapped[str] = mapped_column(Text)
    structure: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    structural_changes: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    semantic_changes: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime.datetime] = mapped_column(DateTime, default=datetime.datetime.utcnow)

    document: Mapped["Document"] = relationship(back_populates="versions")
