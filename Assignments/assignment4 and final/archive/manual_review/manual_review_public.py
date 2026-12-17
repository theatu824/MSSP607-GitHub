# Build the public version of the manual review (language validation only).
# Input: filled Manual_Review.xlsx + analysis DataFrame `d` with columns
#        id, body, lang_original (heuristic), lang_detected, lang (consensus)
import re, pandas as pd
from lingua import LanguageDetectorBuilder
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment, PatternFill, Border, Side

def build_public(d, filled="Manual_Review.xlsx", out="Manual_Review_Language_Validation.xlsx"):
    # --- Sheet A: 60-post random sample, language column only
    A = pd.read_excel(filled, "A_Validation", dtype={"post_id": str})
    A = A[["review_no", "post_id", "body", "manual_lang"]].merge(
        d[["id", "lang"]].rename(columns={"id": "post_id", "lang": "consensus_lang"}), on="post_id", how="left")
    # --- Sheet C: only the rows that were actually labeled
    C = pd.read_excel(filled, "C_Pending", dtype={"post_id": str})
    C = C[C.manual_lang.notna()][["review_no", "post_id", "body", "manual_lang"]]
    C = C.merge(d[["id", "lang_original"]].rename(columns={"id": "post_id", "lang_original": "heuristic_lang"}),
                on="post_id", how="left")
    # Lingua's full ISO code (same URL/@handle cleaning as in the main analysis)
    det = LanguageDetectorBuilder.from_all_languages().build()
    def lingua_code(x):
        x = re.sub(r"(?i)https?://\S+|www\.\S+|\b[\w.-]+\.[a-z]{2,}/\S*|(?<!\w)@[\w.]+", " ", str(x))
        s = det.compute_language_confidence_values(re.sub(r"\s+", " ", x).strip())
        return s[0].language.iso_code_639_1.name.lower() if s and s[0].value > 0 else "unknown"
    C["lingua_lang"] = C.body.map(lingua_code)

    F = "Arial"; hdr = Font(name=F, bold=True, color="FFFFFF"); hfill = PatternFill("solid", fgColor="404040")
    thin = Side(style="thin", color="BFBFBF"); bd = Border(top=thin, bottom=thin, left=thin, right=thin)
    wb = Workbook()

    def sheet(ws, df, widths, checks):
        cols = list(df.columns) + [c for c, _ in checks]
        ws.append(cols)
        for i, c in enumerate(cols, 1):
            cell = ws.cell(1, i); cell.font = hdr; cell.fill = hfill
            cell.alignment = Alignment(wrap_text=True, vertical="center")
            ws.column_dimensions[cell.column_letter].width = widths.get(c, 13)
        L = {c: ws.cell(1, i).column_letter for i, c in enumerate(cols, 1)}
        for r, row in enumerate(df.itertuples(index=False), 2):
            ws.append(list(row) + [f"=IF({L['manual_lang']}{r}={L[ref]}{r},1,0)" for _, ref in checks])
        for row in ws.iter_rows(min_row=2):
            for cell in row:
                cell.font = Font(name=F, size=10); cell.border = bd
                cell.alignment = Alignment(wrap_text=True, vertical="top")
        ws.freeze_panes = "C2"
        return L, len(df) + 1

    wa = wb.active; wa.title = "A_Random_Sample"
    LA, nA = sheet(wa, A, {"body": 70}, [("consensus_correct", "consensus_lang")])
    wc = wb.create_sheet("C_Disagreements")
    LC, nC = sheet(wc, C, {"body": 80}, [("heuristic_correct", "heuristic_lang"), ("lingua_correct", "lingua_lang")])

    s = wb.create_sheet("Summary", 0)
    s.column_dimensions["A"].width = 58; s.column_dimensions["B"].width = 14; s.column_dimensions["C"].width = 14
    rows = [
        ("Manual language validation (MSSP 6070 Final Project, Section 7)", None, None),
        ("Measure", "Correct", "Share"),
        ("A. Consensus label vs. manual label (random sample, n = 60)",
         f"=SUM(A_Random_Sample!{LA['consensus_correct']}2:{LA['consensus_correct']}{nA})", f"=B3/{nA-1}"),
        ("C. Heuristic vs. manual label (disagreement posts, n = 80 labeled)",
         f"=SUM(C_Disagreements!{LC['heuristic_correct']}2:{LC['heuristic_correct']}{nC})", f"=B4/{nC-1}"),
        ("C. Lingua vs. manual label (disagreement posts, n = 80 labeled)",
         f"=SUM(C_Disagreements!{LC['lingua_correct']}2:{LC['lingua_correct']}{nC})", f"=B5/{nC-1}"),
        (None, None, None),
        ("Sampling: Sheet A is a simple random sample of 30 English and 30 Chinese posts from the consensus sample "
         "(pandas .sample, random_state = 607). Sheet C lists the 80 of 144 classifier-disagreement posts that were "
         "manually labeled. Annotation was done without viewing model output. 'mixed' (Chinese–English) counts as incorrect.", None, None),
        ("Label codes: en English, zh Chinese, ko Korean, ja Japanese, tl Tagalog, other / unknown. "
         "Theme, sentiment, emotion and question-function coding were not completed and are not included.", None, None),
        ("Source of inputs: manual_lang = author's annotation; consensus_lang, heuristic_lang, lingua_lang = model output "
         "from the analysis notebook.", None, None),
    ]
    for r in rows: s.append(list(r))
    for row in s.iter_rows():
        for c in row: c.font = Font(name=F, size=10); c.alignment = Alignment(wrap_text=True, vertical="top")
    s["A1"].font = Font(name=F, bold=True, size=12)
    for c in s[2]: c.font = Font(name=F, bold=True, size=10)
    for r in (3, 4, 5): s[f"C{r}"].number_format = "0.0%"
    for r in (7, 8, 9): s.merge_cells(f"A{r}:C{r}"); s.row_dimensions[r].height = 45
    wb.save(out)
    return A, C

if __name__ == "__main__":  # Colab: build_public(df, "Manual_Review.xlsx")
    d = pd.read_pickle("/home/claude/report/final_df.pkl")
    A, C = build_public(d, "/mnt/user-data/uploads/40480f0b-Manual_Review.xlsx",
                        "/home/claude/rev/Manual_Review_Language_Validation.xlsx")
    print((A.manual_lang == A.consensus_lang).sum(), (C.manual_lang == C.heuristic_lang).sum(),
          (C.manual_lang == C.lingua_lang).sum(), C.lingua_lang.value_counts().head(6).to_dict())
