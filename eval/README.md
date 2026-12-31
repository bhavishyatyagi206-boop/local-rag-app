# Does the answer include the requested facts?

From the repository root, run `python -m eval.run` and
`python -m pytest -q tests/test_answer_coverage.py`. The benchmark checks all
expected phrases in each labeled answer body, ignoring the source header,
case and whitespace differences. It prints missing phrases by question ID.
A faithful paraphrase can fail and a misleading answer can contain every phrase.

## Sample PDF regression

On the same 22 questions, BM25 and deterministic hash hybrid each produced
14/16 complete answers with the PDF from `e11f768` and 16/16 with the wider
pages. Top-ranked document and page stayed at 16/16, exact citations at 100%
and unsupported questions correctly declined at 6/6. Both runs used local
extractive answers. No live inference or training was involved.

The original page boundary cut off Canberra on page 3 (Q13) and Cape Canaveral
Air Force Station on page 1 (Q14). Only the sample page widths changed.
The PDF text streams, question labels and user-document extraction are unchanged.

To replay the original failure without changing the working tree, run from
a checkout containing the baseline commit and the updated evaluator.

```sh
demo=$(mktemp -d)
cp -R eval sample_docs ragcore.py "$demo/"
git show e11f768:sample_docs/sample.pdf > "$demo/sample_docs/sample.pdf"
(cd "$demo" && python -m eval.run)
```

For a demo, import the updated sample PDF into a fresh workspace, select
Documents and ask “Where are the Deep Space Network antennas located?”
Check that the answer includes Goldstone, Madrid and Canberra on page 3.
