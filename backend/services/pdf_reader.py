# Reads text from a PDF file.
# This service only extracts text. It does not analyse anything.

from io import BytesIO

from pypdf import PdfReader


def extract_text_from_pdf(file_bytes: bytes) -> str:
    # Turn the uploaded bytes into a file-like object pypdf can read.
    reader = PdfReader(BytesIO(file_bytes))

    pages_text = []
    for page in reader.pages:
        # Some pages return None, so fall back to empty text.
        text = page.extract_text() or ""
        pages_text.append(text)

    return "\n".join(pages_text).strip()