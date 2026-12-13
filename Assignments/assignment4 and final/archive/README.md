# Threads research archive

Use only [threads_merged.csv](../threads_merged.csv) for the analysis. It contains 2,791 distinct Threads post IDs from December 11–12, 2026, in New York time. Read it with pandas using encoding="utf-8-sig" and dtype={"id": str}. Post text may contain line breaks.

The search sample combines posts and replies. It is not a census or a representative sample. Relevance labels include provisional and broader-topic judgments. They do not measure sentiment. The source field records the first batch and sources retains overlapping batches. Distinct IDs with repeated text can remain.

## Files

- raw_json.zip contains original browser extension exports, including overlapping pilot and in-progress snapshots. Do not append them together.
- python.zip contains the original Python scripts organized by processing stage.
- intermediate.zip contains screening decisions, samples, audit tables and merge inputs. These overlap the analysis dataset.
- SHA256SUMS records checksums for the dataset and archives.

## Reproduce the final merge

Extract python.zip and intermediate.zip into the same empty working directory, preserving subdirectories. Run `python3 merged_final/merge.py` from that directory. The generated merged_final/threads_merged.csv should match the analysis CSV. Earlier exploratory scripts may expect exports in Downloads, command-line arguments or saved review decisions. The final merge uses saved decisions.

The original base of 1,700 records gained 371 from ABC review, 490 from the 524-record review, 227 unique additions from the 243-record shortlist and 3 from further review. Sixteen shortlist IDs were already present.
