import io
import pdfplumber
from fastapi import HTTPException
from ..config import MAX_PDF

def extract(data: bytes):
    if len(data) > MAX_PDF or not data.startswith(b"%PDF"):
        raise HTTPException(400, "Upload a PDF of 10 MB or less.")
    try:
        with pdfplumber.open(io.BytesIO(data)) as doc:
            text = "\n".join(p.extract_text() or "" for p in doc.pages[:100])
    except Exception:
        raise HTTPException(400, "That PDF could not be read.")
    if not text.strip():
        raise HTTPException(400, "No text found. Scanned PDFs are not supported yet.")
    return text
