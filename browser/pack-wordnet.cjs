// node pack-wordnet.cjs /path/to/wordnet-db/dict > wordnet-31.bin
// Source: wordnet-db@3.1.14, Princeton WordNet 3.1. Preserve its full license in every pack.
const fs = require("node:fs"), zlib = require("node:zlib");
const read = name => fs.readFileSync(process.argv[2] + "/" + name, "utf8").split("\n");
const lines = read("data.noun");
const license = lines.filter(line => line.startsWith(" ")).join("\n");
if (!license.includes("WordNet 3.1 Copyright")) throw Error("Missing WordNet license");
const ids = new Map(), glosses = [];
for (const line of lines) {
  if (!/^\d{8} /.test(line)) continue;
  const gloss = line.split(" | ")[1].split('; "')[0].trim();
  ids.set(line.slice(0,8),glosses.length);
  glosses.push(gloss);
}
const terms = Object.create(null);
for (const line of read("index.noun")) {
  if (!line || line.startsWith(" ")) continue;
  const fields = line.trim().split(/ +/);
  const key = fields[0].replaceAll("_"," ");
  if (!/^[a-z][a-z0-9 '-]{1,79}$/.test(key)) continue;
  const senses = fields.slice(-Number(fields[2])).map(id => ids.get(id));
  if (senses.includes(undefined)) throw Error(key);
  terms[key] = senses.slice(0,3);
}
console.error(Object.keys(terms).length,"terms",glosses.length,"glosses");
process.stdout.write(zlib.gzipSync(JSON.stringify({license,terms,glosses}),{level:9}));
