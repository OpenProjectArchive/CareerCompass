import { readdir, readFile } from 'node:fs/promises';
import YAML from 'yaml';
const dir = 'src/content/skills';
const files = (await readdir(dir)).filter(f => f.endsWith('.yaml'));
const ids = new Set(files.map(f => f.replace(/\.yaml$/, '')));
let bad = 0;
const byCat = {};
for (const f of files) {
  const id = f.replace(/\.yaml$/, '');
  let d;
  try { d = YAML.parse(await readFile(`${dir}/${f}`, 'utf8')); }
  catch (e) { console.log(`PARSE FAIL ${f}: ${e.message}`); bad++; continue; }
  byCat[d.category] = (byCat[d.category] ?? 0) + 1;
  for (const r of d.relatedSkills ?? []) if (!ids.has(r)) { console.log(`BAD REF  ${id} -> ${r}`); bad++; }
  if (!d.summary) { console.log(`NO SUMMARY ${id}`); bad++; }
  for (const a of d.aliases ?? []) if (a.trim().length < 2) { console.log(`SHORT ALIAS ${id}: "${a}"`); bad++; }
}
console.log(`\n역량 ${files.length}개, 문제 ${bad}건`);
console.log('분류별:', byCat);
