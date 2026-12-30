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
