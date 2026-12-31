"""Sample regressions and independent checks of the answer metric."""
from pathlib import Path
from types import SimpleNamespace

import pytest

from eval.run import build_evaluation_kb, evaluate_configuration, load_dataset

ROOT = Path(__file__).resolve().parents[1]


@pytest.mark.parametrize("case_id", [13, 14])
def test_pdf_answer_preserves_right_margin(case_id):
    questions = load_dataset(ROOT / "eval" / "questions.json")
    case = next(q for q in questions if q["id"] == case_id)
    kb, pages = build_evaluation_kb(ROOT / "sample_docs")
    page = pages["sample.pdf"][case["expected_page"]].casefold()
    answer = kb.ask(case["question"])["answer"].casefold()
    for phrase in case["expected_keywords"]:
        assert phrase in page
        assert phrase in answer


def test_correct_citation_can_still_have_an_incomplete_answer():
    page = "The north clinic opens at noon."
    result = {
        "answer": "Based on north.txt (Page 1):\n\nThe clinic opens at noon.",
        "status": "answered",
        "citations": [{"doc_name": "north.txt", "page_number": 1, "excerpt": page}],
    }
    case = {"id": 101, "question": "Which clinic opens at noon?", "is_answerable": True,
            "expected_docs": ["north.txt"], "expected_keywords": ["north", "noon"]}
    metrics = evaluate_configuration(SimpleNamespace(ask=lambda **kw: result), [case],
                                     {"north.txt": {1: page}}, "synthetic")
    assert metrics["citation_validity"] == 1
    assert metrics["answer_phrase_coverage"] == 0
    assert metrics["missing_phrases"] == [(101, ["north"])]


def test_holdout_whitespace_case_and_number_boundaries():
    from eval.run import missing_answer_phrases

    answer = "The museum opens at 11 AM.\nप्रवेश शुल्क 50 रुपये है।"
    assert missing_answer_phrases(answer, ["MUSEUM opens", "11 am", "50  रुपये"]) == []
    assert missing_answer_phrases(answer, ["1 am", "5 रुपये"]) == ["1 am", "5 रुपये"]


def test_unlabeled_questions_are_excluded():
    case = {"question": "Any update?", "expected_docs": [], "is_answerable": True}
    result = {"status": "no_relevant_context", "citations": []}
    metrics = evaluate_configuration(SimpleNamespace(ask=lambda **kw: result), [case], {}, "unlabeled")
    assert metrics["answer_phrase_coverage"] is None
    assert metrics["labeled_answers"] == 0
