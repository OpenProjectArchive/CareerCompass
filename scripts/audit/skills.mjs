import { readdir, readFile } from 'node:fs/promises';
import YAML from 'yaml';

const SK = 'src/content/skills', PO = 'src/content/postings';
const meta = {};
for (const f of (await readdir(SK)).filter(f => f.endsWith('.yaml'))) {
  const d = YAML.parse(await readFile(`${SK}/${f}`, 'utf8'));
  meta[f.replace(/\.yaml$/, '')] = { name: d.name, cat: d.category };
}

const posts = [];
for (const f of (await readdir(PO)).filter(f => f.endsWith('.yaml'))) {
  posts.push(YAML.parse(await readFile(`${PO}/${f}`, 'utf8')));
}

const count = {}, firms = {}, samples = {};
for (const p of posts) {
  for (const s of new Set([...(p.required ?? []), ...(p.preferred ?? [])])) {
    count[s] = (count[s] ?? 0) + 1;
    (firms[s] ??= {})[p.company] = (firms[s][p.company] ?? 0) + 1;
    (samples[s] ??= []).push(`${p.company} — ${p.title}`);
  }
}

const arg = process.argv[2];
if (arg) {                                   // 한 역량 자세히 보기
  const top = Object.entries(firms[arg] ?? {}).sort((a,b)=>b[1]-a[1]).slice(0,8);
  console.log(`${arg} (${meta[arg]?.name}) — ${count[arg] ?? 0}건`);
  console.log('회사:', top.map(([c,n])=>`${c} ${n}`).join(' · '));
  console.log('샘플:');
  for (const s of (samples[arg] ?? []).slice(0, 12)) console.log('  ', s);
} else {                                     // 전체 분포
  const rows = Object.keys(meta).map(id => ({
    id, n: count[id] ?? 0, cat: meta[id].cat,
    pct: Math.round(((count[id] ?? 0) / posts.length) * 100),
    top: Object.entries(firms[id] ?? {}).sort((a,b)=>b[1]-a[1])[0],
  })).sort((a,b) => b.n - a.n);
  console.log(`공고 ${posts.length}건 · 역량 ${rows.length}개\n`);
  for (const r of rows) {
    const share = r.top ? Math.round((r.top[1] / r.n) * 100) : 0;
    const warn = r.pct >= 60 ? ' ⚠넓음' : share >= 50 && r.n >= 10 ? ` ⚠${r.top[0]}편중 ${share}%` : '';
    console.log(`${String(r.n).padStart(4)}  ${String(r.pct).padStart(3)}%  ${r.cat.padEnd(11)} ${r.id}${warn}`);
  }
  console.log(`\n0건: ${rows.filter(r=>r.n===0).map(r=>r.id).join(', ') || '없음'}`);
}
