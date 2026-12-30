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
const env={console,assert,crypto,performance,URL,AbortController,Event,Wllama,location:{href:"https://example.org/"},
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
