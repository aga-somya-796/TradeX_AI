"""
TradeX AI - Master Academic Project Documentation Generator
Orchestrates all builder modules, creates the complete academic DOCX report, converts to PDF,
and verifies page counts.
"""

import os
import sys
import subprocess
from pathlib import Path

# Add docs directory to sys.path
BASE_DIR = Path(__file__).resolve().parent
REPO_ROOT = BASE_DIR.parent
sys.path.insert(0, str(BASE_DIR))

# Ensure required libraries are importable.
# If running with a Python interpreter that lacks python-docx, auto-switch to project venv.
try:
    import docx
except ImportError:
    venv_candidates = [
        REPO_ROOT / "ai-assistant" / ".venv" / "Scripts" / "python.exe",
        REPO_ROOT / "ml-service" / ".venv" / "Scripts" / "python.exe",
    ]
    found_venv = None
    for venv_py in venv_candidates:
        if venv_py.exists():
            found_venv = venv_py
            break

    if found_venv:
        print(f"[BOOTSTRAP] 'docx' library is not installed in current interpreter: {sys.executable}")
        print(f"[BOOTSTRAP] Auto-delegating execution to project virtual environment: {found_venv}\n")
        result = subprocess.run([str(found_venv), str(Path(__file__).resolve())] + sys.argv[1:])
        sys.exit(result.returncode)
    else:
        print("[ERROR] 'docx' package is not installed.")
        print("Please run: pip install python-docx docx2pdf pypdf")
        sys.exit(1)

from builder.helpers import create_document
from builder.front_matter import build_front_matter
from builder.part1_foundation import build_part1_foundation
from builder.part2_design import build_part2_design
from builder.part3_ml_deeplearning import build_part3_ml_deeplearning
from builder.part4_assistant_paper_ui import build_part4_assistant_paper_ui
from builder.part5_evaluation_wrapup import build_part5_evaluation_wrapup
from builder.part6_appendices import build_part6_appendices

DOCS_DIR = BASE_DIR
DOCX_OUT = DOCS_DIR / "TradeX_AI_Final_Project_Documentation.docx"
PDF_OUT = DOCS_DIR / "TradeX_AI_Final_Project_Documentation.pdf"


def main():
    print("=" * 70)
    print("   TradeX AI – B.Tech Final Year Academic Report Generator")
    print("=" * 70)

    print("[DOCX BUILDER] 1. Initializing blank A4 Document...")
    doc = create_document()

    print("[DOCX BUILDER] 2. Building Front Matter (Cover, Certificate, Declaration, Acknowledgement, Abstract, TOC, Abbreviations)...")
    build_front_matter(doc)

    print("[DOCX BUILDER] 3. Building Part 1: Foundation (Chapters 1, 2, 3)...")
    build_part1_foundation(doc)

    print("[DOCX BUILDER] 4. Building Part 2: Design & Fundamentals (Chapters 4, 5, 6, 7)...")
    build_part2_design(doc)

    print("[DOCX BUILDER] 5. Building Part 3: ML, Deep Learning & Ensembling (Chapters 8, 9, 10, 11)...")
    build_part3_ml_deeplearning(doc)

    print("[DOCX BUILDER] 6. Building Part 4: Conversational AI, Database, UI, APIs, Security (Chapters 12, 13, 14, 15, 16)...")
    build_part4_assistant_paper_ui(doc)

    print("[DOCX BUILDER] 7. Building Part 5: Testing, Challenges, Workflow, Results, Conclusion & References (Chapters 17, 18, 19, 20, 21, 22)...")
    build_part5_evaluation_wrapup(doc)

    print("[DOCX BUILDER] 8. Building Part 6: Appendices A, B, C, D...")
    build_part6_appendices(doc)

    print(f"\n[DOCX BUILDER] 9. Saving formatted document to: {DOCX_OUT}...")
    try:
        doc.save(str(DOCX_OUT))
        print(f"       Saved successfully! File size: {os.path.getsize(DOCX_OUT) / 1024:.1f} KB")
    except PermissionError:
        print(f"\n[ERROR] Permission denied when writing to: {DOCX_OUT}")
        print("       Please close Microsoft Word if 'TradeX_AI_Final_Project_Documentation.docx' is currently open!")
        return

    print("\n[PDF CONVERTER] 10. Converting DOCX to PDF via docx2pdf (Microsoft Word COM)...")
    try:
        from docx2pdf import convert
        convert(str(DOCX_OUT), str(PDF_OUT))
        print(f"       PDF successfully generated: {PDF_OUT}")
        print(f"       File size: {os.path.getsize(PDF_OUT) / 1024:.1f} KB")

        # Verify page count with pypdf
        import pypdf
        reader = pypdf.PdfReader(str(PDF_OUT))
        page_count = len(reader.pages)
        print(f"\n=======================================================")
        print(f"   OFFICIAL VERIFIED PDF PAGE COUNT: {page_count} PAGES")
        print(f"=======================================================\n")
    except PermissionError:
        print(f"\n[ERROR] Permission denied when writing to: {PDF_OUT}")
        print("       Please close Adobe Acrobat / PDF Reader if 'TradeX_AI_Final_Project_Documentation.pdf' is currently open!")
    except Exception as e:
        print(f"[PDF CONVERTER ERROR] Conversion failed: {type(e).__name__} - {e}")


if __name__ == "__main__":
    main()
