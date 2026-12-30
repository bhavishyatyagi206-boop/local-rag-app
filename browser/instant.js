// Original bilingual study notes. Match complete requests only, never loose keywords.
const studyAnswer = (() => {
  const topics = [
    ["binary search|बाइनरी सर्च", "Binary search", "A sorted array lets you discard half the remaining values after comparing the target with the middle element. Stop on an exact match. If the target is smaller, search the left half. Otherwise, search the right half until you find it or the range is empty.", "सॉर्टेड ऐरे में बीच के मान से तुलना करके हर बार आधा हिस्सा हटा सकते हैं। लक्ष्य छोटा हो तो बाएँ और बड़ा हो तो दाएँ खोजें।", "O(log n)"],
    ["linear search|लीनियर सर्च", "Linear search", "Check each element in order until you find the target or reach the end. The input can be unsorted.", "लक्ष्य मिलने या सूची खत्म होने तक एक-एक मान जाँचते हैं। सूची को सॉर्ट करना ज़रूरी नहीं है।", "O(n)"],
    ["bfs|breadth first search", "Breadth-first search", "BFS uses a queue to visit a graph one level at a time. It finds shortest paths by edge count in an unweighted graph.", "BFS एक क्यू से ग्राफ़ को स्तर दर स्तर खोजता है। बिना वज़न वाले ग्राफ़ में इससे सबसे कम किनारों वाला रास्ता मिलता है।", "O(V + E)"],
    ["dfs|depth first search", "Depth-first search", "DFS explores one path as far as possible before backtracking. Use recursion or an explicit stack and track visited vertices in graphs.", "DFS एक रास्ते पर जितना हो सके आगे जाता है और फिर वापस लौटता है। इसमें स्टैक या रिकर्शन का उपयोग होता है।", "O(V + E)"],
    ["stack|स्टैक","Stack","The last item added is the first removed (LIFO). Push adds an item to the top and pop removes it. Undo history is a common example.","सबसे बाद में डाली गई चीज़ पहले निकलती है (LIFO)। उदाहरण के लिए, Undo सबसे हाल का बदलाव हटाता है।"],
    ["queue|क्यू","Queue","The first item added is the first removed (FIFO). Enqueue at the back and dequeue from the front, like a line at a ticket counter.","पहले डाली गई चीज़ पहले निकलती है (FIFO), जैसे टिकट की लाइन में।"],
    ["api|एपीआई","API","An application programming interface defines how programs communicate. For example, a weather app requests a city's forecast from a server and receives structured data.","एपीआई दो प्रोग्राम के बीच जानकारी लेने और देने के नियम तय करता है। जैसे मौसम का ऐप सर्वर से तापमान लेता है।"],
    ["rag|retrieval augmented generation|आरएजी","RAG","Retrieval-augmented generation finds passages relevant to a question and supplies them to a language model. The model uses that evidence to draft an answer. Retrieval can improve grounding but cannot guarantee accuracy.","RAG पहले सवाल से जुड़े अंश ढूँढता है। फिर भाषा मॉडल उन अंशों की मदद से जवाब बनाता है। जवाब को स्रोत से मिलाकर जाँचें।"],
    ["dbms|डीबीएमएस","DBMS","A database management system stores, queries and updates structured data. It also manages permissions and concurrent changes. PostgreSQL is one example.","डेटाबेस मैनेजमेंट सिस्टम डेटा को रखने, खोजने और बदलने का सॉफ़्टवेयर है। PostgreSQL इसका एक उदाहरण है।"],
    ["cloud computing|क्लाउड कंप्यूटिंग","Cloud computing","Cloud computing provides servers, storage or software over a network on demand. For example, you can rent a virtual server to host an app.","क्लाउड कंप्यूटिंग में ज़रूरत के अनुसार नेटवर्क से सर्वर, स्टोरेज या सॉफ़्टवेयर मिलता है।"],
    ["machine learning|ml|मशीन लर्निंग","Machine learning","A model learns patterns from examples and applies them to new inputs. A spam classifier, for instance, learns from emails labelled spam or normal.","मॉडल उदाहरणों से पैटर्न सीखकर नए डेटा पर अनुमान लगाता है। जैसे ईमेल को स्पैम या सामान्य बताना।"],
    ["recursion|रिकर्शन","Recursion","A function solves a smaller version of the same problem by calling itself. A base case stops the calls. For example, factorial uses n! = n × (n−1)! with 0! = 1.","फ़ंक्शन उसी समस्या के छोटे रूप को हल करने के लिए खुद को बुलाता है। बेस केस आने पर यह रुकता है।"]
  ];
  const lookup = new Map();
  for (const item of topics) for (const term of item[0].split("|")) lookup.set(term,item);
  return input => {
    const q = input.trim().toLowerCase().replace(/[?!.।]+$/u,"").replace(/[-\s]+/g," ");
    if (/^(hi|hello|hey|नमस्ते)$/.test(q)) return q === "नमस्ते" ? "नमस्ते! आज किस चीज़ में मदद चाहिए?" : "Hi! What would you like to work on?";
    const hindi = /[\u0900-\u097f]|kya hai|in hindi/.test(q);
    const term = q.replace(/^(?:what is |what's |define |explain |tell me about |how does )(?:(?:a|an|the) )?/,"")
      .replace(/ (?:in simple words|in brief|in hindi|work|kya hai|क्या है|समझाओ|कैसे काम करता है)$/,"");
    const complexity = term.match(/^(?:time complexity of (.+)|(.+) time complexity)$/);
    const item = lookup.get(complexity ? complexity[1] || complexity[2] : term);
    if (!item || (complexity && !item[4])) return null;
    const [,title,en,hi,time] = item;
    const cost = time ? "\n\n**"+(hindi ? "समय जटिलता" : "Worst-case time")+"**  "+time+
      (time.includes("V") ? (hindi ? " (एडजेसेंसी लिस्ट में V शीर्ष और E किनारे)" : " with adjacency lists, V vertices and E edges.") : "") : "";
    return "**"+title+"**\n"+(hindi ? hi : en)+cost;
  };
})();

// A small offline gazetteer for unambiguous, present-day capital questions.
// Require a complete match so historical, financial and multi-part questions
// still go to the model. Aliases share one canonical country and answer.
const capitalAnswer = (() => {
  const countries = new Map();
  for (const row of [
    ["India|Bharat|Hindustan|भारत|इंडिया|हिंदुस्तान", "New Delhi", "भारत", "नई दिल्ली"],
    ["Nepal|नेपाल", "Kathmandu", "नेपाल", "काठमांडू"],
    ["Pakistan|पाकिस्तान", "Islamabad", "पाकिस्तान", "इस्लामाबाद"],
    ["Bangladesh|बांग्लादेश", "Dhaka", "बांग्लादेश", "ढाका"],
    ["Bhutan|भूटान", "Thimphu", "भूटान", "थिम्फू"],
    ["China|चीन", "Beijing", "चीन", "बीजिंग"],
    ["Japan|जापान", "Tokyo", "जापान", "टोक्यो"],
    ["France|फ्रांस|फ़्रांस", "Paris", "फ्रांस", "पेरिस"],
    ["Italy|इटली", "Rome", "इटली", "रोम"],
    ["Germany|जर्मनी", "Berlin", "जर्मनी", "बर्लिन"],
    ["Spain|स्पेन", "Madrid", "स्पेन", "मैड्रिड"],
    ["Russia|रूस", "Moscow", "रूस", "मॉस्को"],
    ["Australia|ऑस्ट्रेलिया", "Canberra", "ऑस्ट्रेलिया", "कैनबरा"],
    ["Canada|कनाडा", "Ottawa", "कनाडा", "ओटावा"],
    ["Brazil|ब्राज़ील|ब्राजील", "Brasília", "ब्राज़ील", "ब्रासीलिया"],
    ["the United Kingdom|United Kingdom|UK|ब्रिटेन", "London", "ब्रिटेन", "लंदन"],
    ["the United States|the United States of America|United States|United States of America|USA|the USA|US|the US|अमेरिका", "Washington, D.C.", "अमेरिका", "वॉशिंगटन डीसी"],
    ["the United Arab Emirates|United Arab Emirates|UAE|the UAE|यूएई", "Abu Dhabi", "यूएई", "अबू धाबी"],
    ["South Korea|दक्षिण कोरिया", "Seoul", "दक्षिण कोरिया", "सियोल"],
    ["New Zealand|न्यूजीलैंड", "Wellington", "न्यूजीलैंड", "वेलिंगटन"]
  ]) {
    const names = row[0].split("|");
    for (const name of names) countries.set(name.toLowerCase(), [names[0], ...row.slice(1)]);
  }
  return input => {
    const q = input.toLowerCase().replace(/’/g,"'").replace(/\s+/g," ").trim()
      .replace(/[?!.।]+$/u,"").trim();
    const match = q.match(/^(?:(?:what is|what's|which is|name|tell me|can you tell me) )?(?:the )?capital(?: city)? of (.+)$/)
      || q.match(/^(?:(?:what is|what's) )?(.+)'s capital(?: city)?$/)
      || q.match(/^(.+?) (?:ki|ka|की|का) (?:rajdhani|raajdhani|राजधानी|capital)(?: (?:kya hai|kya h|kaun si hai|क्या है|कौन सी है))?$/);
    const hit = match && countries.get(match[1]);
    if (!hit) return null;
    const [country, city, hindiCountry, hindiCity] = hit;
    if (/[\u0900-\u097f]/.test(q)) return hindiCountry + " की राजधानी **" + hindiCity + "** है।";
    if (/ (ki|ka) /.test(q)) return country + " ki rajdhani **" + city + "** hai.";
    return "The capital of " + country + " is **" + city + "**.";
  };
})();

// Only a fixed, same-origin asset is requested. Neither the topic nor the
// question is put in a URL. A missing pack must never prevent generation.
const reference = (() => {
  const file = "wordnet-31.bin";
  let opening, index;
  function topic(input) {
    if (input.length > 140) return null;
    const q = input.toLowerCase().trim().replace(/[?.!]+$/, "").trim().replace(/\s+/g," ");
    const match = q.match(/^(?:what is|what['’]s|define|definition of|meaning of|what is the meaning of|what is the definition of) (?:an? |the )?([a-z][a-z0-9 '-]{1,79})$/)
      || q.match(/^what does ([a-z][a-z0-9 '-]{1,79}) mean$/);
    if (!match) return null;
    let key = match[1].replace(/^(?:meaning|definition) of (?:the |an? )?/,"");
    // Avoid interpreting pronouns, relative dates and ambiguous short acronyms as nouns.
    if (/^(?:it|this|that|these|those|he|she|they|you|me|my|our|your|their|its|today|tomorrow|yesterday|now|current|latest|next|previous|first|last|best|time|weather|date|news|python|planet|rust|go|swift)\b/.test(key)) return null;
    if (key === "ai") key = "artificial intelligence";
    if (key.length <= 3 && !/^(cpu|ram|rom|url|dna|rna|sun|ice|air|sky|sea|car|cat|dog)$/.test(key)) return null;
    return key;
  }
  async function unpack(response) {
    if (!response.ok || !response.body) throw Error("Reference unavailable");
    const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
    const data = await new Response(stream).json();
    if (!data.terms || !Array.isArray(data.glosses)) throw Error("Invalid reference");
    return data;
  }
  async function read() {
    let cache;
    try {
      cache = await caches.open("bai-reference-31-v1");
      const saved = await cache.match(file);
      if (saved) return await unpack(saved);
    } catch {}
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const response = await fetch(file, {signal:controller.signal});
      const copy = cache && response.clone();
      const data = await unpack(response);
      if (copy) void cache.put(file,copy).catch(()=>{});
      return data;
    } finally { clearTimeout(timer); }
  }
  function load() {
    if (!globalThis.DecompressionStream) return Promise.resolve(null);
    if (!opening) opening = read().then(data => index = data).catch(() => {
      opening = null;
      return null;
    });
    return opening;
  }
  async function lookup(input) {
    const key = topic(input);
    if (!key) return null;
    const db = index || await load();
    if (!db || !Object.hasOwn(db.terms,key)) return null;
    const senses = db.terms[key].map(id => db.glosses[id])
      .filter(text => text && !/\b(?:currently|today|presently)\b/i.test(text));
    // For ambiguous entries prefer a technical sense and show a second meaning.
    const technical = text => /computer science|programming language|\bsoftware\b|computer program|^\(biology\)/i.test(text);
    senses.sort((a,b) => Number(technical(b)) - Number(technical(a)));
    if (!senses.length) return null;
    const meanings = senses.slice(0,2).map(text => text[0].toUpperCase()+text.slice(1)+(/[.?!]$/.test(text)?"":"."));
    return "**" + key + "**\n" + meanings.join("\n\n**Also**  ");
  }
  return {lookup,topic,load};
})();
