import io
from docx import Document as DocxDocument
from docx.shared import Pt
from typing import Dict, Any

def generate_docx_report(doc_name: str, struct_diff: Dict[str, Any], semantic_diff: Dict[str, Any]) -> io.BytesIO:
    """
    Создает DOCX отчет на основе структурных и семантических изменений.
    """
    doc = DocxDocument()
    
    # Заголовок
    title = doc.add_heading(f"Отчет об изменениях: {doc_name}", 0)
    
    # --- Секция 1: Краткое резюме ---
    doc.add_heading("1. Краткое резюме (ИИ)", level=1)
    summary_text = semantic_diff.get("comment", "Резюме не предоставлено.")
    doc.add_paragraph(summary_text)
    
    if "translate" in semantic_diff:
        doc.add_heading("Простым языком:", level=2)
        doc.add_paragraph(semantic_diff["translate"])

    if "links" in semantic_diff:
        doc.add_heading("Ссылки на нормы:", level=2)
        doc.add_paragraph(semantic_diff["links"])

    # --- Секция 2: Структурные изменения ---
    doc.add_heading("2. Структурные изменения", level=1)
    
    details = struct_diff.get("details", {})
    
    if details.get("added"):
        doc.add_heading("Добавленные разделы:", level=2)
        for item in details["added"]:
            doc.add_paragraph(f"• {item.get('title')} ({item.get('type')})", style='List Bullet')
            
    if details.get("removed"):
        doc.add_heading("Удаленные разделы:", level=2)
        for item in details["removed"]:
            doc.add_paragraph(f"• {item.get('title')} ({item.get('type')})", style='List Bullet')
            
    if details.get("modified"):
        doc.add_heading("Измененные разделы:", level=2)
        for item in details["modified"]:
            title_text = f"• {item.get('title')}"
            if "old_title" in item:
                title_text += f" (ранее: {item['old_title']})"
            doc.add_paragraph(title_text, style='List Bullet')
            
            # Если есть вложенные изменения (например, кол-во параграфов)
            for change in item.get("changes", []):
                p = doc.add_paragraph(f"  - {change}")
                p.paragraph_format.left_indent = Pt(20)

    # --- Секция 3: Детальные смысловые изменения ---
    if semantic_diff.get("changes"):
        doc.add_heading("3. Детальные смысловые изменения", level=1)
        for change in semantic_diff["changes"]:
            doc.add_heading(f"Тип: {change.get('type', 'Изменение')}", level=2)
            
            table = doc.add_table(rows=1, cols=2)
            table.style = 'Table Grid'
            hdr_cells = table.rows[0].cells
            hdr_cells[0].text = 'Старая редакция'
            hdr_cells[1].text = 'Новая редакция'
            
            row_cells = table.add_row().cells
            row_cells[0].text = change.get("old", "")
            row_cells[1].text = change.get("new", "")
            
            doc.add_paragraph(f"Комментарий: {change.get('comment', '')}")
            doc.add_paragraph("") # Отступ

    # Сохраняем в буфер
    target_stream = io.BytesIO()
    doc.save(target_stream)
    target_stream.seek(0)
    return target_stream
