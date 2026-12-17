# Generates the blank manual-review workbook (Manual_Review.xlsx).
# Requires a DataFrame `d` with columns: id, body, lang (en / zh / pending), has_question.
# In Colab, replace the read_pickle line with your own DataFrame, e.g.  d = df.copy()

import pandas as pd, re
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment, PatternFill, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
d=pd.read_pickle("final_df.pkl")   # <- or: d = df.copy()
cons=d[d.lang.isin(["en","zh"])]
A=pd.concat([cons[cons.lang==L].sample(30,random_state=607) for L in ["en","zh"]]).sample(frac=1,random_state=1)
q=cons[cons.has_question & ~cons.id.isin(A.id)]
B=pd.concat([q[q.lang==L].sample(30,random_state=607) for L in ["en","zh"]]).sample(frac=1,random_state=2)
C=d[d.lang=="pending"].sample(frac=1,random_state=3)
qsent=lambda b: "  |  ".join(s.strip() for s in re.findall(r"[^。！!？?\n]*[?？]+",b))
F="Arial"; hdr=Font(name=F,bold=True,color="FFFFFF"); hfill=PatternFill("solid",fgColor="404040")
inp=PatternFill("solid",fgColor="FFF2CC"); thin=Side(style="thin",color="BFBFBF"); bd=Border(top=thin,bottom=thin,left=thin,right=thin)
wrap=Alignment(wrap_text=True,vertical="top"); norm=Font(name=F,size=10)
wb=Workbook()
def sheet(ws,cols,rows,inputs,dvs):
    ws.append([c for c,_ in cols])
    for i,(c,w) in enumerate(cols,1):
        cell=ws.cell(1,i); cell.font=hdr; cell.fill=hfill; cell.alignment=Alignment(wrap_text=True,vertical="center"); ws.column_dimensions[cell.column_letter].width=w
    for r in rows: ws.append(r)
    n=len(rows)+1
    for row in ws.iter_rows(min_row=2,max_row=n):
        for cell in row:
            cell.font=norm; cell.alignment=wrap; cell.border=bd
            if ws.cell(1,cell.column).value in inputs: cell.fill=inp
    for col_names,opts in dvs:
        dv=DataValidation(type="list",formula1='"'+",".join(opts)+'"',allow_blank=True); ws.add_data_validation(dv)
        for cn in col_names:
            idx=[c for c,_ in cols].index(cn)+1; L=ws.cell(1,idx).column_letter; dv.add(f"{L}2:{L}{n}")
    ws.freeze_panes="C2"; ws.row_dimensions[1].height=32
    return n
# --- Instructions
ins=wb.active; ins.title="Instructions"
lines=[("Manual review workbook – MSSP 6070 Final Project",True),
("Fill in only the yellow columns. Model labels are hidden so they do not influence your judgment; results are matched back by post_id.",False),("",False),
("Sheet A_Validation (60 posts: random sample, 30 English + 30 Chinese, shuffled)",True),
("manual_lang: zh / en / mixed / other / unknown — the predominant language.",False),
("Theme columns: enter 1 if the post clearly involves the theme; leave blank otherwise (blank = 0). A post can have several themes.",False),
("  grief = mourning, sympathy, condolences · justice = legal process, charges, sentencing, accountability · solidarity = rallies, petitions, donations, calls to unite",False),
("  safety = public or subway safety, fear, police · racism = anti-Asian hate, discrimination · victim_resp = debate on whether Liang provoked the conflict (either side)",False),
("  interethnic = discussion of race relations or the race of those involved · voice = speaking up, breaking silence, refusing to be passive or an easy target",False),
("manual_sentiment: negative / neutral / positive — the overall feeling expressed.",False),
("manual_emotion: anger / sadness / fear / joy / none — the main emotion (use none for purely informational posts).",False),("",False),
("Sheet B_Questions (60 posts containing a question mark: 30 English + 30 Chinese, not overlapping with A)",True),
("q_function: genuine (seeks information) / reflection (self or own community) / criticism (challenges authorities, public figures, or those who stayed silent) / argument (debates an opposing side or group) / other",False),
("q_target: self_community / public_figures_institutions / opposing_group_side / suspects_justice / other",False),
("direction: inward (own community or self) / outward (other groups, opposing sides) / neither",False),("",False),
("Sheet C_Pending (144 posts where the two language detectors disagreed)",True),
("manual_lang: en / zh / es / ko / vi / ja / fr / id / tl / other / unknown. A quick skim is enough.",False),("",False),
("Example row (format only)",True),
("A_Validation: manual_lang = zh · solidarity = 1 · voice = 1 · manual_sentiment = negative · manual_emotion = sadness · notes = 'calls to speak up for Liang'",False),
("Progress (filled rows)",True)]
for t,b in lines: ins.append([t]); ins.cell(ins.max_row,1).font=Font(name=F,bold=b,size=11 if b else 10)
ins.column_dimensions["A"].width=150
for r in ins.iter_rows(): r[0].alignment=Alignment(wrap_text=True,vertical="top")
p0=ins.max_row
# --- A
wa=wb.create_sheet("A_Validation")
themes=["grief","justice","solidarity","safety","racism","victim_resp","interethnic","voice"]
colsA=[("review_no",9),("post_id",14),("body",70),("manual_lang",11)]+[(t,9) for t in themes]+[("manual_sentiment",13),("manual_emotion",13),("notes",28)]
rowsA=[[i+1,r.id,r.body,""]+[""]*8+["","",""] for i,(_,r) in enumerate(A.iterrows())]
nA=sheet(wa,colsA,rowsA,{"manual_lang",*themes,"manual_sentiment","manual_emotion","notes"},
 [(["manual_lang"],["zh","en","mixed","other","unknown"]),(themes,["1","0"]),(["manual_sentiment"],["negative","neutral","positive"]),(["manual_emotion"],["anger","sadness","fear","joy","none"])])
# --- B
wbq=wb.create_sheet("B_Questions")
colsB=[("review_no",9),("post_id",14),("body",62),("question_sentences",40),("q_function",14),("q_target",20),("direction",11),("notes",26)]
rowsB=[[i+1,r.id,r.body,qsent(r.body),"","","",""] for i,(_,r) in enumerate(B.iterrows())]
nB=sheet(wbq,colsB,rowsB,{"q_function","q_target","direction","notes"},
 [(["q_function"],["genuine","reflection","criticism","argument","other"]),(["q_target"],["self_community","public_figures_institutions","opposing_group_side","suspects_justice","other"]),(["direction"],["inward","outward","neither"])])
# --- C
wc=wb.create_sheet("C_Pending")
colsC=[("review_no",9),("post_id",14),("body",90),("manual_lang",12),("notes",26)]
rowsC=[[i+1,r.id,r.body,"",""] for i,(_,r) in enumerate(C.iterrows())]
nC=sheet(wc,colsC,rowsC,{"manual_lang","notes"},[(["manual_lang"],["en","zh","es","ko","vi","ja","fr","id","tl","other","unknown"])])
# progress formulas
for k,(name,col,n) in enumerate([("A_Validation","D",nA),("B_Questions","E",nB),("C_Pending","D",nC)]):
    ins.cell(p0+1+k,1).value=f'="{name}: "&COUNTA(\'{name}\'!{col}2:{col}{n})&" / {n-1} rows filled"'
    ins.cell(p0+1+k,1).font=Font(name=F,size=10)
wb.save("Manual_Review.xlsx"); print(len(A),len(B),len(C))
