// Bundle the UI and small chat scripts atomically. Leave WASM and PDF tools lazy.
const fs = require("node:fs");
const read = file => fs.readFileSync(file,"utf8");
let html = read("template.html")
  .replace('<link rel="stylesheet" href="studio.css">', () => "<style>"+read("studio.css")+"</style>")
  .replace('<img src="bloom.svg" class="bloom" alt="" />', () => read("bloom.svg").replace("<svg ", '<svg aria-hidden="true" class="bloom" '));
for (const name of ["instant.js","brain.js?v=studio","local.js?v=studio"]) {
  const code = read(name.split("?")[0]);
  if (/<\/script/i.test(code)) throw Error("Unsafe script terminator");
  html = html.replace('<script src="'+name+'"></script>', () => "<script>"+code+"</script>");
}
fs.writeFileSync("index.html",html);
