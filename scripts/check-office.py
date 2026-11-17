"""Check the exported DOCX and PPTX against the typography floor.

Run after scripts/export-test.ts:
    python scripts/check-office.py
"""
import sys
from pathlib import Path

from docx import Document
from docx.shared import Pt
from pptx import Presentation
from pptx.util import Pt as PPt


def check_docx(path: Path) -> list[str]:
    problems: list[str] = []
    doc = Document(path)
    if not doc.sections:
        problems.append("DOCX: no sections")
        return problems
    section = doc.sections[0]
    header = " ".join(p.text for p in section.header.paragraphs).strip()
    footer = " ".join(p.text for p in section.footer.paragraphs).strip()
    if not header:
        problems.append("DOCX: header is empty")
    if "Page" not in footer:
        problems.append("DOCX: footer has no page numbers")

    def scan(paragraphs, where: str):
        for p in paragraphs:
            for run in p.runs:
                if run.font.size is not None and run.font.size < Pt(12):
                    problems.append(f"DOCX {where}: {run.font.size.pt} pt text: {run.text[:40]!r}")

    scan(doc.paragraphs, "body")
    for table in doc.tables:
        for row in table.rows:
            for cell in row.cells:
                scan(cell.paragraphs, "table")
    scan(section.header.paragraphs, "header")
    scan(section.footer.paragraphs, "footer")

    body = "\n".join(p.text for p in doc.paragraphs)
    if "The Cell Cycle" not in body:
        problems.append("DOCX: title missing from the body")
    if not doc.tables:
        problems.append("DOCX: table missing")
    print(f"DOCX: {len(doc.paragraphs)} paragraphs, {len(doc.tables)} table(s), header={header!r}, footer={footer!r}")
    return problems


def check_pptx(path: Path) -> list[str]:
    problems: list[str] = []
    prs = Presentation(path)
    sizes: list[float] = []
    for i, slide in enumerate(prs.slides, 1):
        for shape in slide.shapes:
            if not shape.has_text_frame:
                continue
            for p in shape.text_frame.paragraphs:
                for run in p.runs:
                    if run.font.size is not None:
                        sizes.append(run.font.size.pt)
                        if run.font.size < PPt(20):
                            problems.append(f"PPTX slide {i}: {run.font.size.pt} pt text: {run.text[:40]!r}")
    if len(prs.slides) < 6:
        problems.append("PPTX: expected at least 6 slides")
    if not sizes:
        problems.append("PPTX: no text runs found")
    print(f"PPTX: {len(prs.slides)} slides, text sizes {sorted(set(sizes))}")
    return problems


def main() -> int:
    root = Path(__file__).resolve().parent.parent
    docx_path, pptx_path = root / "tmp" / "export-test.docx", root / "tmp" / "export-test.pptx"
    problems: list[str] = []
    for path, check in ((docx_path, check_docx), (pptx_path, check_pptx)):
        if not path.exists():
            problems.append(f"missing {path}; run scripts/export-test.ts first")
            continue
        problems.extend(check(path))
    for p in problems:
        print("FAIL:", p)
    if not problems:
        print("PASS: DOCX body >= 12 pt and PPTX text >= 20 pt")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
