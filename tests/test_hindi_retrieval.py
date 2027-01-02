"""Offline Hindi retrieval checks for the server and standalone Python engines.

Run python -m pytest -q tests/test_hindi_retrieval.py. Against ea4e345, five
synthetic cases across three configurations improved from 0/15 to 15/15.
The separate station holdout went from 0/3 to 3/3. The 22 sample benchmark
questions still pass with BM25 and local hashing. No live model or training.
Shared content words can still match unrelated facts.
"""
import pytest

import ragcore
from browser import ragcore as browser_core


@pytest.fixture(params=["bm25", "local-hash", "browser-bm25"])
def kb(request):
    core = browser_core if request.param == "browser-bm25" else ragcore
    index = core.KnowledgeBase()
    if request.param == "local-hash":
        index.set_embedding_provider(core.DeterministicLocalEmbeddingProvider())
    return index


@pytest.mark.parametrize("question", ["छुट्टी कब है?", "क्या है?", "बस कहाँ है?"])
def test_grammar_alone_is_not_evidence(kb, question):
    kb.add_document("a", "notes.txt", [(1, "परीक्षा सोमवार को है।"), (2, "पुस्तकालय सुबह खुलता है।")])
    result = kb.ask(question)
    assert result["status"] == "no_relevant_context"
    assert result["citations"] == []


def test_only_cite_the_matching_page_and_sentence(kb):
    kb.add_document("a", "notes.txt", [
        (1, "परीक्षा सोमवार को है।"),
        (2, "कक्षा खाली है। पुस्तकालय सुबह खुलता है।"),
    ])
    result = kb.ask("पुस्तकालय कब खुलता है?")
    assert [c["page_number"] for c in result["citations"]] == [2]
    assert "पुस्तकालय सुबह खुलता है।" in result["answer"]
    assert "कक्षा" not in result["answer"]


def test_mixed_language_topic(kb):
    kb.add_document("a", "notes.txt", [(1, "कक्षा में दस बच्चे हैं।"), (2, "Queue uses FIFO.")])
    result = kb.ask("Queue में क्या होता है?")
    assert [c["page_number"] for c in result["citations"]] == [2]
    assert "FIFO" in result["answer"]


def test_holdout_station_notes(kb):
    kb.add_document("b", "rail.txt", [(3, "ट्रेन दिल्ली से चली थी।"), (4, "टिकट की कीमत सौ रुपये थी।")])
    assert kb.ask("उड़ान की अवधि कितनी थी?")["citations"] == []
    assert [c["page_number"] for c in kb.ask("ट्रेन कहाँ से चली थी?")["citations"]] == [3]
