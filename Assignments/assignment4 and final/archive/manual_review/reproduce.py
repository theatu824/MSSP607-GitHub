"""Run from any directory. The output directory must be new."""
from pathlib import Path
import os, runpy, sys
import pandas as pd

here = Path(__file__).resolve().parent
out = Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path.cwd()/'review_run'
frame = pd.read_csv(here/'language_frame.csv', dtype=str)
data = pd.read_csv(here.parent.parent/'threads_merged_final.csv', dtype=str, keep_default_na=False)
d = frame.merge(data[['id','body']], on='id', validate='one_to_one', sort=False)
assert len(d)==len(frame)==len(data)==2791
d['has_question'] = d.body.str.contains('[?？]')
out.mkdir(parents=True, exist_ok=False)
os.chdir(out)
d.to_pickle('final_df.pkl')
try:
    runpy.run_path(str(here/'make_manual_review.py'))
finally:
    Path('final_df.pkl').unlink()
book = here/'Manual_Review_Language_Validation.xlsx'
for name, blank, pairs in [
    ('A_Random_Sample','A_Validation',[('consensus_lang','lang')]),
    ('C_Disagreements','C_Pending',[('heuristic_lang','lang_original'),('lingua_lang','language_code')])]:
    labels = pd.read_excel(book, sheet_name=name, dtype=str,keep_default_na=False)
    sampled = pd.read_excel('Manual_Review.xlsx',sheet_name=blank,dtype=str)
    assert labels.post_id.is_unique and labels.manual_lang.ne('').all()
    assert labels.post_id.tolist()==labels.review_no.map(sampled.set_index('review_no').post_id).tolist()
    if name.startswith('A'): assert len(labels)==len(sampled)==60
    else: assert len(labels)==80 and len(sampled)==144
    for col,ref in pairs:
        assert labels[col].eq(labels.post_id.map(frame.set_index('id')[ref])).all()
        correct = labels.manual_lang.eq(labels[col])
        print(name,col,int(correct.sum()),len(labels),f'{correct.mean():.2%}')
