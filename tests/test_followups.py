"""FastAPI document follow-ups using isolated SQLite, sample and synthetic notes.

Run python -m pytest -q tests/test_followups.py. On ef0e1a0 the ten development
cases passed 2/10 and the separate Hindi holdout passed 0/1. The scoped
citation lookup passed 10/10 and 1/1 respectively. The Ollama call is simulated.
Only explicit continuation phrases are recognized. Offline extraction repeats
the relevant sentence and cannot generate an expanded explanation.
"""
from pathlib import Path

import pytest

from tests.test_api import client
from tests.test_chat import conversation


def upload(client, kb, filename, data):
    response = client.post(f"/kbs/{kb}/documents", files={"files": (filename, data)})
    assert response.status_code in (200, 201)
    return response.json()[0]["id"]


def ask(client, url, question, **options):
    response = client.post(url, json={"mode": "documents", "content": question, **options})
    assert response.status_code == 200, response.text
    return response.json()


@pytest.fixture
def maintenance(client):
    kb, url = conversation(client)
    data = (Path(__file__).resolve().parents[1] / "sample_docs" / "sample.txt").read_bytes()
    upload(client, kb, "handbook.txt", data)
    reply = ask(client, url, "When does scheduled cluster maintenance occur?")
    assert reply["content"] == "Scheduled cluster maintenance occurs every Tuesday at 02:00 UTC."
    return kb, url


@pytest.mark.parametrize("query", [
    "Tell me more about penguins.",
    "Does it support refunds?",
    "What is its price?",
])
def test_unsupported_topic_does_not_reuse_old_evidence(client, maintenance, query):
    _, url = maintenance
    reply = ask(client, url, query)
    assert reply["citations"] == []
    assert "No relevant context" in reply["content"]


@pytest.mark.parametrize("query", ["Tell me more.", "Explain that again!", "फिर से बताओ।"])
def test_explicit_followup_keeps_the_right_sentence(client, maintenance, query):
    _, url = maintenance
    reply = ask(client, url, query)
    assert reply["content"] == "Scheduled cluster maintenance occurs every Tuesday at 02:00 UTC."
    assert reply["citations"][0]["doc_name"] == "handbook.txt"


def test_repeated_followup_does_not_drift_to_a_distractor(client, maintenance):
    kb, url = maintenance
    upload(client, kb, "sale.txt", b"Tell me more about our summer sale.")
    for query in ["Tell me more", "Repeat that"]:
        reply = ask(client, url, query)
        assert [c["doc_name"] for c in reply["citations"]] == ["handbook.txt"]
        assert reply["content"] == "Scheduled cluster maintenance occurs every Tuesday at 02:00 UTC."


def test_new_topic_search_ignores_generic_request_words(client, maintenance):
    kb, url = maintenance
    upload(client, kb, "sale.txt", b"Tell me more about our summer sale.")
    assert not ask(client, url, "Tell me more about whales.")["citations"]
    assert not ask(client, url, "Repeat that")["citations"]
    assert ask(client, url, "Tell me more about summer.")["citations"][0]["doc_name"] == "sale.txt"


def test_source_switch_and_deletion_end_followups(client, maintenance):
    kb, url = maintenance
    other = upload(client, kb, "guide.txt", b"Campus parking opens at noon.")
    assert not ask(client, url, "Tell me more", doc_ids=[other])["citations"]
    assert ask(client, url, "Parking?")["citations"]
    assert client.delete(f"/documents/{other}").is_success
    assert not ask(client, url, "Repeat that")["citations"]


def test_model_gets_current_request_and_no_private_metadata(client, maintenance, monkeypatch):
    from app.main import kb_manager
    from app.llm import LLMClient

    _, url = maintenance
    kb_manager.llm = LLMClient(provider="ollama")
    calls = []

    def simulate(messages):
        calls.append(messages)
        return "Example reply"

    monkeypatch.setattr(kb_manager.llm, "_chat", simulate)
    ask(client, url, "Explain it again")
    assert calls[0][-1]["content"].endswith("Question: Explain it again")
    assert "02:00 UTC" in calls[0][-1]["content"]
    assert all(set(m) == {"role", "content"} for m in calls[0])
    assert not ask(client, url, "Does it support refunds?")["citations"]
    assert len(calls) == 1


def test_holdout_hindi_in_an_independent_conversation(client):
    kb, url = conversation(client)
    upload(client, kb, "campus.txt", "पुस्तकालय रविवार को बंद है। परीक्षा सोमवार को है।".encode())
    answer = ask(client, url, "परीक्षा कब है?")
    assert answer["content"] == "परीक्षा सोमवार को है।"
    assert ask(client, url, "और बताओ")["content"] == answer["content"]
    other = client.post(f"/kbs/{kb}/conversations", json={}).json()["id"]
    assert not ask(client, f"/conversations/{other}/messages", "और बताओ")["citations"]
