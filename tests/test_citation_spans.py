"""Check the source text itself, independently of the benchmark's score."""
from pathlib import Path
from types import SimpleNamespace

import pytest

from browser.ragcore import evidence_excerpt as browser_excerpt
from eval.run import build_evaluation_kb, evaluate_configuration
from ragcore import evidence_excerpt

ROOT = Path(__file__).resolve().parents[1]


def test_maintenance_preview_is_a_verbatim_page_span():
    kb, pages = build_evaluation_kb(ROOT / "sample_docs")
    citation = kb.ask("When does scheduled cluster maintenance occur?")["citations"][0]
    assert (citation["doc_name"], citation["page_number"]) == ("sample.txt", 1)
    quote = citation["excerpt"]
    assert "02:00" in quote
    assert quote in pages["sample.txt"][1]


@pytest.mark.parametrize("excerpt", [evidence_excerpt, browser_excerpt])
def test_late_match_in_single_sentence(excerpt):
    page = "ordinary background " * 18 + "checkpoint closes at noon"
    quote = excerpt(page, "checkpoint", limit=55)
    assert "checkpoint closes at noon" in quote
    assert 0 < len(quote) <= 55
    assert " " + quote in page


def test_matching_prefix_cannot_hide_an_invented_ending():
    prefix = "Campus library opening hours for the first week of the semester are "
    result = {"status": "answered", "citations": [
        {"doc_name": "notes", "page_number": 1, "excerpt": prefix + "9am."}
    ]}
    fake = SimpleNamespace(ask=lambda **kwargs: result)
    cases = [{"question": "Library hours?", "expected_docs": ["notes"], "is_answerable": True}]
    pages = {"notes": {1: prefix + "8am."}}
    assert evaluate_configuration(fake, cases, pages, "fixture")["citation_validity"] == 0


@pytest.mark.parametrize("excerpt", [evidence_excerpt, browser_excerpt])
def test_hindi_quote_preserves_page_and_punctuation(excerpt):
    sentence = "आज कार्यशाला का समय सुबह दस बजे है।"
    page = "अध्याय एक। " * 9 + sentence + " आगे की जानकारी " * 6
    quote = excerpt(page, "कार्यशाला", limit=len(sentence) + 8)
    assert sentence in quote
    assert quote in page


def test_original_offsets_survive_casefold_expansion():
    page = "Straße " * 50 + "CAFÉ closes at six."
    quote = evidence_excerpt(page, "cafe\u0301", limit=40)
    assert "CAFÉ closes at six." in quote
    assert quote in page


def test_holdout_separate_pages_with_repeated_headings():
    from ragcore import KnowledgeBase

    page = "Lab timetable\n" + "General notices. " * 20 + "Robotics meets on Thursday."
    kb = KnowledgeBase()
    kb.add_document("labs", "labs.txt", [(3, "Lab timetable\nArt meets on Friday."), (4, page)])
    citation = kb.ask("When does robotics meet?")["citations"][0]
    assert citation["page_number"] == 4
    assert "Robotics meets on Thursday." in citation["excerpt"]
    assert citation["excerpt"] in page
