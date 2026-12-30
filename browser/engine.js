importScripts("pyodide.js");
const ready = (async () => {
  const py = await loadPyodide({ indexURL: new URL(".", self.location.href).href });
  const source = await (await fetch("ragcore.py")).text();
  py.FS.writeFile("ragcore.py", source);
  py.runPython("import ragcore, json");
  return py;
})();
onmessage = async ({ data }) => {
  try {
    const py = await ready;
    py.globals.set("request_data", JSON.stringify(data));
    const result = py.runPython(`
payload=json.loads(request_data)
if "docs" in payload:
    kb=ragcore.KnowledgeBase()
    for doc in payload["docs"]:
        for page,text in enumerate(doc["pages"],1):
            kb.chunks.extend(ragcore.chunk_text(text,doc["id"],doc["name"],page))
    kb.reindex()
response=kb.ask(payload["question"],top_k=3)
for cite in response["citations"]:
    cite["full"]=next(c.text for c in kb.chunks if c.id==cite["chunk_id"])
json.dumps(response)
`);
    postMessage(JSON.parse(result));
  } catch (e) {
    postMessage({ error: String(e) });
  }
};
