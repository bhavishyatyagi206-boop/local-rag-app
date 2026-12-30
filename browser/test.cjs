const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const context = { localStorage:{ getItem:()=>null, setItem(){} }, crypto, performance, AbortController, assert, console };
const source = ["brain", "instant", "local"].map(n => fs.readFileSync(n+".js","utf8")).join("\n");
vm.runInNewContext(source.replace("    prepareDraft,", "    mock(m){runtime=m},prepareDraft,") + `
(async()=>{
  assert(studyAnswer("Explain binary search").includes("O(log n)"));
  assert(studyAnswer("API क्या है?").includes("एपीआई"));
  assert(studyAnswer("what is a queue").includes("FIFO"));
  for(const q of ["write binary search in C++","why is BFS slow?","what is my API key?","do you know RAG?"])
    assert.equal(studyAnswer(q),null);
  const calls=[];
  brain.mock({tokenize:async()=>[],createCompletion:async(p,o)=>{
    calls.push([p,o.nPredict]);
    if(o.nPredict)o.onNewToken(0,null,"Test");
    return "Test";
  }});
  store.chats.push({id:"test",kb:"start",messages:[]});
  const ask=(content,mode="chat")=>api("/conversations/test/messages","POST",{content,mode,stream(){}});
  for (const [q,city] of [
    ["what is the capital of India?", "New Delhi"],
    ["What’s India's capital?", "New Delhi"],
    ["भारत की राजधानी क्या है?", "नई दिल्ली"],
    ["India ki rajdhani kya hai?", "New Delhi"],
    ["Capital city of Australia?", "Canberra"],
    ["What is the capital of the USA?", "Washington, D.C."],
  ]) {
    const result=await ask(q);
    assert.equal(result.debug.provider,"fact");
    assert(result.content.includes(city));
  }
  for (const q of ["What was the capital of India?", "capital of India in 1900",
    "capital of India and China", "financial capital of India", "capital of Atlantis"])
    assert.equal(capitalAnswer(q),null);
  store.chats[0].messages.length=0;
  const r=await ask("Explain binary search");
  assert.equal(r.debug.provider,"study");
  assert.equal((await ask("15% of 240")).debug.provider,"calculator");
  assert.equal(calls.length,0);
  brain.prepareDraft("What is a compiler?");
  await new Promise(resolve=>setTimeout(resolve,1));
  await ask("What is a compiler?");
  assert.equal(calls[0][1],0);
  assert(calls[1][0].startsWith(calls[0][0]));
  assert.equal(calls[1][1],128);
  await ask("Write a program");
  assert.equal(calls[2][1],560);
  answer=async()=>({citations:[],answer:"None",debug:{}});
  assert.equal((await ask("Explain binary search","documents")).debug.provider,"extractive");
  const capital="What is the capital of India?";
  assert.equal((await ask(capital,"documents")).debug.provider,"extractive");
  assert.equal((await ask(capital,"auto")).debug.provider,"fact");
  console.log("PASS multilingual capitals, unsupported variants, document isolation and Auto fallback");
  console.log("PASS study lookup, Hindi, unsupported questions, arithmetic, simulated draft and inference, document isolation");
})()`,{...context,setTimeout});
