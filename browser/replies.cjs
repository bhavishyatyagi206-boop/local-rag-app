const vm = require('node:vm');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const source=['brain','instant','local'].map(n=>fs.readFileSync(n+'.js','utf8')).join('\n')
  .replace('const { Wllama } = await import("./wllama.mjs");','');
let downloads=0;
const attempts=[];
class Wllama {
  async loadModel(){}
  async tokenize(){return [1]}
  async createCompletion(prompt,options){
    attempts.push(options.useCache);
    assert(prompt.includes("Why is the sky blue?"));
    if(options.useCache)return "";
    options.onNewToken(1,null,"Scattering");
    return "Scattering";
  }
}
const env={setTimeout,clearTimeout,console,assert,crypto,performance,URL,AbortController,Event,Wllama,location:{href:"https://example.org/"},
  document:{getElementById(){return null},dispatchEvent(){}},
  Blob:class {size=490000000;slice(){return {text:async()=>"GGUF"}}},
  fetch:async()=>{downloads++;return {ok:true,body:{getReader:()=>({read:async()=>({done:true})})}}}};
(async()=>{
  await vm.runInNewContext(source+`
  (async()=>{
    assert(sessionOnly);
    const c=await api("/kbs/start/conversations","POST",{title:"Test"});
    const loading=brain.load(null,true);
    const response=await api("/conversations/"+c.id+"/messages","POST",{content:"Why is the sky blue?",mode:"chat",stream(){}});
    await loading;
    assert.equal(response.content,"Scattering");
    assert.equal(c.messages.length,2);
  })()`,env);
  assert.equal(downloads,1);
  assert.deepEqual(attempts,[true,false]);
  console.log("PASS blocked storage, shared startup, pending question and empty-response retry (mock model)");
})();

// Run the real composer queue with a stub DOM and simulated model.
const queueStats={starts:0,retries:0};
const html=fs.readFileSync('index.html','utf8');
const controller=html.slice(html.indexOf('async function send()'),html.indexOf('$("composer").onsubmit'));
vm.runInNewContext(source+ `
(async()=>{
  let chat="", active, sending=false, uploading=false;
  const queued=[], kb="start", chats=[], input={}, logo="", main={classList:{remove(){}}};
  const visible=[], el=()=>({isConnected:true,remove(){},append(){}}), $=()=>({...el(),value:"chat"});
  function render(m){visible.push(m.content)}
  function historyList(){} function error(){} function sync(){} function scrollDown(){}
  ${controller}
  const post=value=>{input.value=value;return send()};
  const tasks=Array.from({length:20},(_,i)=>post("Compute topic number "+i));
  const id=chat;
  tasks.push(post("What is the capital of India?"));
  assert.match(queued.at(-1).preview,/New Delhi/);
  assert.equal(queued.length,20);
  assert.equal(input.value,"");
  chat="";
  tasks.push(post("1+2"));
  input.value="unsent draft";
  await Promise.all(tasks);
  assert.equal(input.value,"unsent draft");
  assert.equal(sending,false);
  assert.equal(queued.length,0);
  assert(sessionOnly);
  const first=chats.find(c=>c.id===id);
  assert.equal(first.messages.length,42);
  assert.equal(first.messages[41].debug.provider,"fact");
  for(let i=0;i<20;i++){
    assert.equal(first.messages[i*2].content,"Compute topic number "+i);
    assert.equal(first.messages[i*2+1].content,"Result "+i);
  }
  assert.equal(chats[0].messages.length,2);
  assert.equal(chats[0].messages[1].content,"1+2 = **3**");
  assert(!visible.some(m=>m.startsWith("Result")));
  assert.equal(stats.starts,1);
  assert.equal(stats.retries,1);
  console.log("PASS 20 queued turns, one model start, cache failure recovery, chat isolation, quota and draft (simulated)");
})()`,{...env,fetch:async()=>({ok:true,body:{getReader:()=>({read:async()=>({done:true})})}}),setInterval,clearInterval,stats:queueStats,
  localStorage:{getItem:()=>null,setItem(){throw {name:'QuotaExceededError'}}},
  Wllama:class{
    async loadModel(){queueStats.starts++}
    async tokenize(){return [1]}
    async createCompletion(prompt,options){
      const n=Array.from(prompt.matchAll(/Compute topic number (\d+)/g)).at(-1)[1];
      if(n==="5" && options.useCache){queueStats.retries++;throw Error("Cache failure")}
      return "Result "+n;
    }
  }
});

// Real compressed reference, synthetic prompts and a simulated generator.
// Keep the holdout separate from examples used to design the matcher.
const referenceCases=[
  ["What is photosynthesis?",/radiant energy/i],
  ["Define an algorithm",/rule/i],
  ["What is a compiler?",/computer science/i],
  ["What is gravity?",/attraction/i],
  ["What is Java?",/programming language/i],
  ["What is a neural network?",/computer architecture/i],
];
const holdout=[
  ["What is a telescope?",/optical|magnif/i],
  ["What is evaporation?",/vapor|gas/i],
  ["Define a volcano",/lava|earth|rock/i],
  ["What does glacier mean?",/ice/i],
  ["What is a photon?",/light|radiation/i],
  ["What is an ecosystem?",/organisms/i]
];
const pack=fs.readFileSync('wordnet-31.bin');
const assets=[];
vm.runInNewContext(source.replace("    prepareDraft,", "    mock(m){runtime=m},prepareDraft,")+`
(async()=>{
  await brain.warmSaved();
  assert.equal(assets.length,0);
  let calls=0;
  brain.mock({tokenize:async()=>[],createCompletion:async()=>{calls++;return "Simulated"}});
  const chat=createChat("start","Reference");
  const ask=(content,mode="chat")=>api("/conversations/"+chat.id+"/messages","POST",{content,mode,stream(){}});
  for (const group of [referenceCases,holdout]) {
    const times=[];
    for (const [q,pattern] of group) {
      const reply=await ask(q);
      assert.equal(reply.debug.provider,"reference",q);
      assert.match(reply.content,pattern,q+" "+reply.content);
      times.push(reply.debug.timings_ms.total);
    }
    console.log("PASS",group===holdout?"holdout":"reference",group.length,"lookups, Node ms (local file)",times);
  }
  assert.equal(calls,0);
  assert.equal(assets.length,1);
  assert.equal(assets[0],"wordnet-31.bin");
  for(const q of ["What is it?", "What is my name?", "Why is ice cold?",
      "What is photosynthesis in Hindi?", "What is a qzxunknown?", "Write a C++ compiler"])
    assert.equal((await ask(q)).debug.provider,"local",q);
  answer=async()=>({answer:"Source",citations:[{doc_name:"sample",page_number:2,full:"Sample text"}],debug:{}});
  assert.equal((await ask("What is gravity?","documents")).content,"Source");
  assert.equal((await ask("What is gravity?","auto")).citations[0].page_number,2);
  answer=async()=>({answer:"None",citations:[],debug:{}});
  assert.equal((await ask("What is gravity?","auto")).debug.provider,"reference");
  console.log("PASS context, unknown terms, open-ended generation routing, document priority");
})()`,{...env,referenceCases,holdout,assets,Response,DecompressionStream,
  fetch:async file=>{assets.push(file);return new Response(pack)}});

// Even a broken reference must fall back to an already saved model.
const warmStats={calls:0,downloads:0};
vm.runInNewContext(source+`
(async()=>{
  await Promise.all([brain.warmSaved(),brain.warmSaved()]);
  assert(brain.ready);
  assert.equal(warmStats.calls,1);
  const c=createChat("start","Corrupt asset");
  const reply=await api("/conversations/"+c.id+"/messages","POST",{content:"Define gravity",mode:"chat",stream(){}});
  assert.equal(reply.debug.provider,"local");
  assert.equal(warmStats.downloads,0);
  console.log("PASS shared cached startup, damaged pack fallback and zero model downloads (simulated)");
})()`,{...env,Response,DecompressionStream,warmStats,
  navigator:{storage:{getDirectory:async()=>({getFileHandle:async()=>({getFile:async()=>new env.Blob()})})}},
  fetch:async file=>{if(file!=="wordnet-31.bin")warmStats.downloads++;return new Response("invalid")},
  Wllama:class{
    async loadModel(){warmStats.calls++}
    async tokenize(){return [1]}
    async createCompletion(){return "Simulated fallback"}
  }});
