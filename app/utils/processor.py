import io
import re
from typing import Dict, List, Tuple
import pdfplumber
from docx import Document as DocxDocument
from fastapi import UploadFile

def process_document(file: UploadFile) -> Tuple[str, List[Dict]]:
    content = file.file.read()
    file_extension = file.filename.split(".")[-1].lower()
    
    if file_extension == "docx":
        return _process_docx(content)
    elif file_extension == "pdf":
        return _process_pdf(content)
    else:
        raise ValueError("Unsupported file format")

def _process_docx(content: bytes) -> Tuple[str, List[Dict]]:
    doc = DocxDocument(io.BytesIO(content))
    full_text = []
    structure = []
    
    current_section = None
    current_chapter = None
    current_article = None

    for para in doc.paragraphs:
        text = para.text.strip()
        if not text: continue
        full_text.append(text)
        
        # Regex for structural elements
        is_section = re.match(r"^(SECTION|РАЗДЕЛ)\s*(\d+|[IVXLC]+)", text, re.IGNORECASE)
        is_chapter = re.match(r"^(CHAPTER|ГЛАВА)\s*(\d+|[IVXLC]+)", text, re.IGNORECASE)
        is_article = re.match(r"^(ARTICLE|СТАТЬЯ)\s*(\d+)", text, re.IGNORECASE)
        # Often clauses look like "1.1. " or "1. " at the start
        is_clause = re.match(r"^(\d+\.)+\s+", text)

        if is_section:
            current_section = {"type": "Section", "title": text, "children": []}
            structure.append(current_section)
            current_chapter = None
            current_article = None
        elif is_chapter:
            current_chapter = {"type": "Chapter", "title": text, "children": []}
            if current_section:
                current_section["children"].append(current_chapter)
            else:
                structure.append(current_chapter)
            current_article = None
        elif is_article:
            current_article = {"type": "Article", "title": text, "paragraphs": 0, "children": []}
            if current_chapter:
                current_chapter["children"].append(current_article)
            elif current_section:
                current_section["children"].append(current_article)
            else:
                structure.append(current_article)
        elif is_clause:
            clause = {"type": "Clause", "title": text[:50] + "...", "length": len(text)}
            if current_article:
                current_article["children"].append(clause)
                current_article["paragraphs"] += 1
            elif current_chapter:
                current_chapter["children"].append(clause)
            else:
                structure.append(clause)
        else:
            if current_article:
                current_article["paragraphs"] += 1
            elif current_chapter:
                current_chapter["children"].append({"type": "Paragraph", "length": len(text)})
            else:
                structure.append({"type": "Paragraph", "length": len(text)})
                
    return "\n".join(full_text), structure

def _process_pdf(content: bytes) -> Tuple[str, List[Dict]]:
    full_text = []
    structure = []
    
    current_section = None
    current_chapter = None
    current_article = None
    
    with pdfplumber.open(io.BytesIO(content)) as pdf:
        for page in pdf.pages:
            text = page.extract_text()
            if not text: continue
            for line in text.split("\n"):
                line = line.strip()
                if not line: continue
                full_text.append(line)
                
                is_section = re.match(r"^(SECTION|РАЗДЕЛ)\s*(\d+|[IVXLC]+)", line, re.IGNORECASE)
                is_chapter = re.match(r"^(CHAPTER|ГЛАВА)\s*(\d+|[IVXLC]+)", line, re.IGNORECASE)
                is_article = re.match(r"^(ARTICLE|СТАТЬЯ)\s*(\d+)", line, re.IGNORECASE)
                is_clause = re.match(r"^(\d+\.)+\s+", line)

                if is_section:
                    current_section = {"type": "Section", "title": line, "children": []}
                    structure.append(current_section)
                    current_chapter = None
                    current_article = None
                elif is_chapter:
                    current_chapter = {"type": "Chapter", "title": line, "children": []}
                    if current_section: current_section["children"].append(current_chapter)
                    else: structure.append(current_chapter)
                    current_article = None
                elif is_article:
                    current_article = {"type": "Article", "title": line, "paragraphs": 0, "children": []}
                    if current_chapter: current_chapter["children"].append(current_article)
                    elif current_section: current_section["children"].append(current_article)
                    else: structure.append(current_article)
                elif is_clause:
                    clause = {"type": "Clause", "title": line[:50] + "...", "length": len(line)}
                    if current_article:
                        current_article["children"].append(clause)
                        current_article["paragraphs"] += 1
                    elif current_chapter:
                        current_chapter["children"].append(clause)
                    else:
                        structure.append(clause)
                else:
                    if current_article:
                        current_article["paragraphs"] += 1
    
    return "\n".join(full_text), structure
