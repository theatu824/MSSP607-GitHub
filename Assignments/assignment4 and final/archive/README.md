# Threads research archive

This directory documents the collection, screening and language validation used in Assignment 4 and the MSSP 6070 Final Project. Start with the [project folder](../) and [analysis dataset](../threads_merged_final.csv). The [Assignment 4 feature table](../threads_cleaned.csv) contains derived variables for the same study. Read IDs as strings and preserve embedded newlines.

## Data access and privacy

Original browser exports include account names and unrelated search results. The current file listing omits the raw JSON archive. Original exports are available from the author upon request, subject to privacy review. Earlier commits can still contain these exports. Processed CSVs, notebook outputs, intermediate files and quoted text may retain links, handles or identifying details. Treat these materials as identifiable and avoid further redistribution.

## Browser collection

The [Chrome extension](chrome_extension/) was developed with OpenAI Codex assistance. The source snapshots cover [v3](chrome_extension/v3.0/), [v4](chrome_extension/v4.0/) and [v5](chrome_extension/v5.0/). Each version folder contains a Chrome Manifest V3 configuration, control panel and JavaScript. For inspection in Chrome, select a single version folder using Load unpacked under Developer mode. Reproducing the saved analysis does not require collecting new posts.

The extension read search results loaded in the Threads browser interface, recorded post identifiers, text and timestamps, and exported JSON. Later versions automated keyword and time-window searches and logged progress. The publication window covers December 11 and 12, 2026, New York time. Retained records include searches for Jacky Liang, 梁杰财, 梁傑財, 梁杰才 and Stop Asian Hate. Search ranking, loading delays, language and uneven time coverage can affect which posts appear. The sample includes posts and replies and does not represent all Threads users.

## Screening and processing

- [python.zip](python.zip) preserves historical Python scripts. Research/collect.py is an exploratory API client. Browser source is stored separately above.
- [intermediate.zip](intermediate.zip) contains overlapping screening tables and saved merge inputs. Do not concatenate these files.
- To replay the historical merge, extract both ZIPs into one empty directory and run `python3 merged_final/merge.py`. This produces the earlier threads_merged.csv. The current analysis uses threads_merged_final.csv. Earlier exploratory scripts may depend on local inputs or original exports.
- The base sample contained 1,700 records. Later screening added 371 and 490. The supplementary shortlist added 227 unique records after 16 overlaps. Three further records brought the total to 2,791 distinct IDs. Relevance labels describe screening decisions, not sentiment.

## Manual language validation

[Public workbook](manual_review/Manual_Review_Language_Validation.xlsx) · [Sampling script](manual_review/make_manual_review.py) · [Publication script](manual_review/manual_review_public.py) · [Reproduction script](manual_review/reproduce.py)

Sheet A samples 30 English and 30 Chinese consensus records separately with pandas random_state 607. The consensus label matched 57 of 60 manual labels (95%). A mixed-language label counts as a mismatch. Sheet C covers the 80 manually labeled cases among 144 classifier disagreements. The character heuristic matched 59 of 80 (73.75%) and Lingua matched 18 of 80 (22.50%) using its full language codes. These conditional results do not estimate accuracy across the entire dataset. The Summary sheet calculates results from both sheets. Theme, sentiment, emotion and question-function annotation were incomplete and are excluded.

From this archive directory, install pandas and openpyxl, then run `python3 manual_review/reproduce.py` with a new output directory as an optional argument. The script joins [saved classifier labels](manual_review/language_frame.csv) to the project CSV by ID, preserves the sampling order, runs the original blank workbook generator and verifies sample membership and accuracy against the public workbook. The blank template includes an optional question sample. Its presence does not indicate completed coding. The original publication script requires the privately completed workbook and Lingua. Import its build_public function with your own paths instead of using its machine-specific example.

SHA256SUMS lists the current data tables and archived materials. Verify from this directory using `shasum -a 256 -c SHA256SUMS`.
