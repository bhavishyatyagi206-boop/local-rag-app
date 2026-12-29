"""Conversation contracts tested without external model calls."""
import httpx
import pytest

from app.llm import LLMClient, LLMError
from tests.test_api import client


def conversation(client):
    kb = client.post("/kbs", json={"name": "Study"}).json()["id"]
    conv = client.post(f"/kbs/{kb}/conversations", json={"title": "Study"}).json()
    return kb, f"/conversations/{conv['id']}/messages"


@pytest.mark.parametrize("provider", ["ollama", "openai_compatible"])
def test_conversational_models(client, monkeypatch, provider):
    from app.main import kb_manager
    kb_manager.llm = LLMClient(provider=provider)
    calls = []

    def respond(url, **kwargs):
        calls.append(kwargs["json"]["messages"])
        msg = {"role": "assistant", "content": "Use a queue."}
        data = {"message": msg} if provider == "ollama" else {"choices": [{"message": msg}]}
        return httpx.Response(200, json=data, request=httpx.Request("POST", url))

    monkeypatch.setattr("app.llm.httpx.post", respond)
    kb, url = conversation(client)
    for question in ("How does BFS work?", "Show it in C++"):
        res = client.post(url, json={"mode": "chat", "content": question})
        assert res.status_code == 200
        assert res.json()["content"] == "Use a queue."
    assert [m["role"] for m in calls[-1]] == ["system", "user", "assistant", "user"]
    assert len(client.get(url).json()) == 4
    client.post(url, json={"mode": "auto", "content": "New topic"})
    assert len(calls[-1]) == 2
    other = client.post(f"/kbs/{kb}/conversations", json={}).json()["id"]
    client.post(f"/conversations/{other}/messages", json={"mode": "auto", "content": "Hello"})
    assert len(calls[-1]) == 2


def test_offline_and_retry(client, monkeypatch):
    from app.main import kb_manager
    kb, url = conversation(client)
    kb_manager.llm = LLMClient(provider="ollama")

    def offline(*args, **kwargs):
        raise LLMError("offline", 503)

    monkeypatch.setattr(kb_manager.llm, "_chat", offline)
    assert client.post(url, json={"content": "  "}).status_code == 422
    assert client.post(url, json={"content": "Hello", "mode": "chat"}).status_code == 503
    assert client.get(url).json() == []
    client.post(f"/kbs/{kb}/documents", files={"files": ("notes.txt", b"BFS uses a queue.")})
    ans = client.post(url, json={"content": "BFS", "mode": "auto"}).json()
    assert ans["debug"]["provider"] == "extractive"
    assert ans["citations"][0]["doc_name"] == "notes.txt"
    assert client.post(url, json={"content": "BFS", "mode": "chat"}).status_code == 503
    miss = client.post(url, json={"content": "penguins", "mode": "documents"}).json()
    assert not miss["citations"] and "No relevant context" in miss["content"]
    assert len(client.get(url).json()) == 4
