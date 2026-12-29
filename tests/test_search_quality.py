"""Regression tests for passage coverage, ranking and evidence scope."""
import pytest

from app.config import settings
from app.database import Database
from app.llm import LLMClient
from app.services import KnowledgeBaseManager
from ragcore import (KnowledgeBase, OllamaEmbeddingProvider, chunk_text,
                     cosine_similarity, evidence_excerpt)


def test_early_paragraph_break_does_not_skip_evidence():
    text = "a" * 275 + "\n\n" + "UniqueEvidence" + " b" * 200
    chunks = chunk_text(text, "id", "notes.txt")
    assert any("UniqueEvidence" in c.text for c in chunks)


def test_unicode_search_and_late_excerpt():
    kb = KnowledgeBase()
    text = "Background. " * 31 + "परीक्षा सोमवार को है।"
    kb.add_document("a", "notes.txt", [(8, text)])
    result = kb.ask("परीक्षा")
    assert result["status"] == "answered"
    assert "सोमवार" in result["answer"]
    assert "सोमवार" in result["citations"][0]["excerpt"]
    assert "सोमवार" in evidence_excerpt(text, "परीक्षा")


def test_cosine_handles_model_vector_scale():
    assert cosine_similarity([10, 0], [1, 1]) == pytest.approx(2 ** -0.5)
    assert cosine_similarity([0, 0], [1, 1]) == 0


def test_scoped_hybrid_cache_and_fallback(monkeypatch):
    kb = KnowledgeBase()
    provider = OllamaEmbeddingProvider()
    kb.set_embedding_provider(provider)
    kb.add_document("a", "a.txt", [(1, "automobile")])
    kb.add_document("b", "b.txt", [(1, "library")])
    calls = []

    def embed(texts):
        calls.extend(texts)
        return [[1, 0] for _ in texts]

    monkeypatch.setattr(provider, "embed_texts", embed)
    for _ in range(2):
        assert kb.retrieve("car", doc_ids=["a"])[0][0].doc_id == "a"
    assert calls == ["automobile", "car", "car"]

    def unavailable(texts):
        raise ConnectionError()

    monkeypatch.setattr(provider, "embed_texts", unavailable)
    assert kb.retrieve("library")[0][0].doc_id == "b"
    assert kb.retrieve("automobile", doc_ids=["a"])[0][1] > 0


def test_configured_embedding_provider_survives_reload(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "EMBEDDING_PROVIDER", "ollama")
    monkeypatch.setattr(settings, "EMBEDDING_MODEL", "demo")
    manager = KnowledgeBaseManager(Database(tmp_path / "test.db"))
    key = manager.create_kb("Test")["id"]
    for _ in range(2):
        assert manager.get_kb_instance(key).embedding_provider.name == "ollama:demo"
        manager.reload_all_from_db()


def test_only_matching_context_reaches_generator(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "EMBEDDING_PROVIDER", "none")
    llm = LLMClient(provider="ollama")
    manager = KnowledgeBaseManager(Database(tmp_path / "test.db"), llm)
    key = manager.create_kb("Test")["id"]
    kb = manager.get_kb_instance(key)
    kb.add_document("a", "a.txt", [(1, "library hours")])
    kb.add_document("b", "b.txt", [(1, "train times")])
    calls = []

    def generate(query, chunks):
        calls.append([c.doc_id for c, _ in chunks])
        return "Example", "ollama", "demo"

    monkeypatch.setattr(llm, "generate_answer", generate)
    assert len(manager.ask(key, "library")["citations"]) == 1
    fallback = manager.ask(key, "penguins")
    assert calls == [["a"], []]
    assert fallback["answer"].startswith("General knowledge")
    assert not fallback["citations"]
