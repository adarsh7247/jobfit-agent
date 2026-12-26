# Splits long text into smaller chunks for embedding and search.
# Overlap keeps shared text between neighbouring chunks,
# so meaning is not cut in the middle.

SECTION_HEADINGS = {
    "SUMMARY": "Summary",
    "OBJECTIVE": "Summary",
    "PROFILE": "Summary",
    "TECHNICAL SKILLS": "Skills",
    "SKILLS": "Skills",
    "EXPERIENCE": "Experience",
    "WORK EXPERIENCE": "Experience",
    "INTERNSHIP": "Experience",
    "PROJECTS": "Projects",
    "EDUCATION": "Education",
    "CERTIFICATIONS": "Certifications",
    "CERTIFICATES": "Certifications",
    "ACHIEVEMENTS": "Achievements",
    "PUBLICATIONS": "Publications",
}


def split_into_chunks(
    text: str,
    chunk_size: int = 500,
    overlap: int = 100,
) -> list[str]:
    if overlap >= chunk_size:
        raise ValueError("overlap must be smaller than chunk_size")

    text = text.strip()
    if not text:
        return []

    chunks = []
    start = 0
    while start < len(text):
        end = start + chunk_size
        chunks.append(text[start:end])
        if end >= len(text):
            break
        start = end - overlap
    return chunks


def _section_for_line(line: str) -> str | None:
    cleaned = line.strip().strip(":").upper()
    if len(cleaned) > 40:
        return None
    return SECTION_HEADINGS.get(cleaned)


def split_with_metadata(text: str, source: str = "resume") -> list[dict]:
    # Returns chunks with labels: which section they came from,
    # whether the source is the resume or the job description,
    # and the chunk number.
    sections: list[tuple[str, str]] = []
    current_section = "Header"
    current_lines: list[str] = []

    for line in text.splitlines():
        section = _section_for_line(line)
        if section:
            if current_lines:
                sections.append((current_section, "\n".join(current_lines)))
            current_section = section
            current_lines = [line]
        else:
            current_lines.append(line)

    if current_lines:
        sections.append((current_section, "\n".join(current_lines)))

    chunks = []
    chunk_index = 0
    for section, section_text in sections:
        for chunk in split_into_chunks(section_text):
            chunks.append(
                {
                    "text": chunk,
                    "metadata": {
                        "section": section,
                        "source": source,
                        "chunk_index": chunk_index,
                    },
                }
            )
            chunk_index += 1
    return chunks