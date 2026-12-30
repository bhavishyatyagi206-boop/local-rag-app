const uid = () => crypto.randomUUID();
const key = "bai-v1";
let sessionOnly = false;
let savedWorkspace;
try { savedWorkspace = JSON.parse(localStorage.getItem(key) || "null"); }
catch { sessionOnly = true; }
const store = savedWorkspace || {
  workspaces: [{ id: "start", name: "My workspace" }],
  chats: [],
  docs: [
    {
      id: "demo",
      kb: "start",
      name: "Algorithms.txt",
      pages: [
        "Binary search halves the remaining search range at each step. Binary search takes O(log n) time on a sorted array.",
        "Breadth-first search visits nodes level by level. BFS uses a queue to process nodes in the order they are discovered.",
        "A stack follows last in, first out order. A queue follows first in, first out order.",
      ],
      status: "indexed",
      page_count: 3,
      chunk_count: 3,
    },
  ],
};
function createChat(kb, title) {
  const c = { kb, id: uid(), title, messages: [] };
  store.chats.unshift(c);
  save(true);
  return c;
}
function save(chatWrite = false) {
  if (sessionOnly) return;
  try {
    localStorage.setItem(key, JSON.stringify(store));
  } catch (err) {
    if (err.name === "SecurityError" || (chatWrite && err.name === "QuotaExceededError")) { sessionOnly = true; return; }
    throw Error("Browser storage is full. Remove a document or try a smaller file.");
  }
}
async function readFile(f) {
  if (f.size > 12 * 1024 * 1024) throw Error("Please use a file smaller than 12 MB.");
  const ext = f.name.split(".").pop().toLowerCase();
  let pages = [];
  if (ext === "txt") pages = [await f.text()];
  else if (ext === "pdf") {
    const pdf = await import("./pdf.min.mjs");
    pdf.GlobalWorkerOptions.workerSrc = "./pdf.worker.min.mjs";
    const doc = await pdf.getDocument({ data: await f.arrayBuffer(), isEvalSupported: false }).promise;
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      pages.push((await page.getTextContent()).items.map((t) => t.str).join(" "));
    }
    await doc.destroy();
  } else if (["xlsx", "docx"].includes(ext)) {
    let total = 0;
    const files = fflate.unzipSync(new Uint8Array(await f.arrayBuffer()), {
      filter: (x) => {
        if (!/^(word\/document|xl\/sharedStrings|xl\/worksheets\/sheet\d+)\.xml$/.test(x.name))
          return false;
        total += x.originalSize;
        if (total > 24000000) throw Error("This file is too large.");
        return true;
      },
    });
    const nodes = (name, tag) =>
      files[name]
        ? [
            ...new DOMParser()
              .parseFromString(fflate.strFromU8(files[name]), "application/xml")
              .getElementsByTagNameNS("*", tag),
          ]
        : [];
    if (ext === "docx")
      pages = [
        nodes("word/document.xml", "p")
          .map((p) => p.textContent)
          .join("\n"),
      ];
    else {
      const shared = nodes("xl/sharedStrings.xml", "si").map((n) => n.textContent);
      pages = Object.keys(files)
        .filter((n) => n.includes("worksheets"))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
        .map((n) =>
          nodes(n, "row")
            .map((row) =>
              [...row.children]
                .map((c) =>
                  c.getAttribute("t") === "s" ? shared[Number(c.textContent)] : c.textContent,
                )
                .join(" "),
            )
            .join("\n"),
        );
    }
  } else throw Error("Choose a PDF, DOCX, XLSX or TXT file.");
  if (!pages.join("").trim())
    throw Error("No readable text found. Use a document with selectable text.");
  if (pages.join("").length > 700000) throw Error("Please split this document into smaller files.");
  return {
    id: uid(),
    pages,
    name: f.name,
    status: "indexed",
    page_count: pages.length,
    chunk_count: pages.reduce((s, p) => s + Math.ceil(p.length / 450), 0),
  };
}
let engine, indexed;
async function answer(question, docs) {
  try {
    engine ??= new Worker("engine.js");
    return await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error("Engine timeout")), 30000);
      const signature = JSON.stringify(docs.map((d) => [d.id, d.name]));
      engine.onmessage = (e) => {
        clearTimeout(timer);
        if (e.data.error) reject(Error(e.data.error));
        else {
          indexed = signature;
          resolve(e.data);
        }
      };
      engine.onerror = () => {
        clearTimeout(timer);
        reject(Error("Engine unavailable"));
      };
      engine.postMessage(indexed === signature ? { question } : { docs, question });
    });
  } catch (e) {
    console.warn(e);
    engine?.terminate();
    engine = null;
    indexed = null;
    const words = (s) => s.toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu) || [];
    const terms = new Set(
      words(question).filter(
        (t) =>
          ![
            "the",
            "a",
            "in",
            "is",
            "how",
            "what",
            "are",
            "does",
            "do",
            "of",
            "to",
            "for",
            "it",
            "on",
          ].includes(t),
      ),
    );
    const matches = [];
    for (const doc of docs)
      doc.pages.forEach((text, i) => {
        for (const line of text.split(/(?<=[.!?।])\s+|\n+/)) {
          const score = [...new Set(words(line))].filter((t) => terms.has(t)).length;
          if (score) matches.push({ line, score, doc, page: i + 1 });
        }
      });
    const best = matches.sort((a, b) => b.score - a.score)[0];
    return {
      answer: best?.line || "No matching passage found.",
      debug: { fallback: true },
      citations: best
        ? [
            {
              doc_id: best.doc.id,
              doc_name: best.doc.name,
              page_number: best.page,
              chunk_id: uid(),
              excerpt: best.line,
              full: best.line,
            },
          ]
        : [],
    };
  }
}
async function api(path, method = "GET", data) {
  const [, group, id, sub, chunk] = path.split("/");
  if (group === "health") return { active_provider: "extractive" };
  if (group === "kbs") {
    if (!id) {
      if (method === "GET") return store.workspaces;
      const item = { id: uid(), name: data.name };
      store.workspaces.push(item);
      save();
      return item;
    }
    if (sub === "documents") {
      if (method === "GET") return store.docs.filter((d) => d.kb === id);
      const added = [];
      for (const f of data.getAll("files")) added.push({ ...(await readFile(f)), kb: id });
      store.docs.push(...added);
      try {
        save();
      } catch (e) {
        store.docs.splice(-added.length);
        throw e;
      }
      return added;
    }
    if (method === "GET") return store.chats.filter((c) => c.kb === id);
    return createChat(id, data.title);
  }
  if (group === "documents") {
    if (sub === "chunks") {
      for (const chat of store.chats)
        for (const msg of chat.messages) {
          const match = msg.citations?.find((c) => c.chunk_id === chunk && c.doc_id === id);
          if (match) return { text: match.full || match.excerpt };
        }
    }
    const doc = store.docs.find((d) => d.id === id);
    if (method === "DELETE") store.docs = store.docs.filter((d) => d !== doc);
    if (method === "PATCH") doc.name = data.name;
    save();
    return doc;
  }
  const c = store.chats.find((c) => c.id === id);
  if (!c) throw Error("Conversation unavailable.");
  if (method === "DELETE") {
    store.chats = store.chats.filter((x) => x !== c);
    save();
    return;
  }
  if (method === "PATCH") {
    c.title = data.title;
    save();
    return c;
  }
  if (method === "GET") return c.messages;
  const start = performance.now();
  let firstToken;
  const scope = { mode: data.mode, documents: data.doc_ids };
  const history = [];
  for (const pair of c.messages.slice(-6).reverse()) {
    if (JSON.stringify(pair.debug?.scope) !== JSON.stringify(scope)) break;
    if (pair.debug?.provider === "calculator") break;
    history.unshift({ role: pair.role, content: pair.content });
  }
  let result = { citations: [], debug: {} },
    provider = "extractive",
    model = "BM25";
  const math = data.mode !== "documents" && calculation(data.content);
  const instant = data.mode === "chat" && studyAnswer(data.content);
  const fact = data.mode !== "documents" && capitalAnswer(data.content);
  if (fact && data.mode === "chat") {
    result.answer = fact;
    provider = "fact";
    model = "Offline geography";
  } else if (instant) {
    result.answer = instant;
    provider = instant.startsWith("**") ? "study" : "greeting";
    model = provider === "study" ? "Local reference" : "Greeting";
  } else if (math) {
    result.answer = math;
    provider = "calculator";
    model = "Arithmetic";
  } else {
    const docs = store.docs.filter(
      (d) => d.kb === c.kb && (!data.doc_ids || data.doc_ids.includes(d.id)),
    );
    if (data.mode !== "chat" && docs.length) {
      result = await answer(data.content, docs);
      if (result.debug.fallback) model = "Keyword fallback";
    }
    const definition = !fact && data.mode !== "documents" && !result.citations.length
      ? await reference.lookup(data.content) : null;
    if (definition) {
      result.answer = definition;
      provider = "reference";
      model = "WordNet 3.1 · English noun definitions";
    } else if (fact && !result.citations.length) {
      result.answer = fact;
      provider = "fact";
      model = "Offline geography";
    } else if (
      data.mode !== "documents" &&
      (!result.citations.length || brain.ready || brain.loading || (await brain.cached()))
    ) {
      try {
        result.answer = await brain.generate(history, data.content, result.citations, (text, generated) => {
          if (generated && text.trim()) firstToken ??= Math.round(performance.now() - start);
          data.stream(text);
        });
        provider = "local";
        model = brain.name();
      } catch (e) {
        if (!result.citations.length) throw e;
        model += " · AI unavailable";
      }
    }
  }
  const msg = {
    role: "assistant",
    content: result.answer,
    citations: result.citations,
    debug: {
      ...result.debug,
      scope,
      provider,
      model,
      timings_ms: { first_token: firstToken, total: Math.round(performance.now() - start) },
    },
  };
  c.messages.push({ role: "user", content: data.content, debug: { scope } }, msg);
  try {
    save(true);
  } catch (e) {
    c.messages.splice(-2);
    throw e;
  }
  return msg;
}
