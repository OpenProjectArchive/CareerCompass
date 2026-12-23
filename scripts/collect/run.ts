/**
 * 채용공고 자동 수집기.
 *
 *   node scripts/collect/run.ts              실제 수집 후 파일 기록
 *   node scripts/collect/run.ts --dry-run    기록하지 않고 결과만 출력
 *   node scripts/collect/run.ts --only=neuralink
 *
 * 무엇을 저장하고 무엇을 저장하지 않는가 —
 * 공고 본문은 저장하지 않습니다. 본문은 역량을 뽑아내는 데만 쓰고 버립니다.
 * 저장하는 건 회사·직무명·근무지·원문 링크·추출된 역량 id 뿐입니다.
 * 이 사이트는 구인 게시판이 아니라 역량 통계를 내는 곳이고, 남의 공고 본문을
 * 공개 사이트에 그대로 올리는 건 재배포라서 피합니다.
 */

import { readFile, writeFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { PROVIDERS } from './lib/providers.ts';
import { buildTerms, htmlToText, matchSkills, type SkillTerm } from './lib/match.ts';
import { extractFacts } from './lib/extract.ts';
import { inferRole } from './lib/roles.ts';
import type { CompanyTarget, RawPosting } from './lib/types.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SKILLS_DIR = join(ROOT, 'src/content/skills');
const POSTINGS_DIR = join(ROOT, 'src/content/postings');
const TARGETS_FILE = join(ROOT, 'scripts/collect/companies.yaml');

/** 이만큼 역량이 안 걸리면 이 사이트와 관련 없는 공고로 봅니다. */
const MIN_SKILL_MATCHES = 3;
/**
 * 그중 기술 분류(신호·ML·개발·데이터·도메인)가 최소 몇 개여야 하는지.
 * 통계·영어·협업만 걸린 공고는 직무를 가리지 않고 나오므로 이 조건으로 걸러냅니다.
 */
const MIN_TECHNICAL_MATCHES = 2;

/**
 * 직무명만 봐도 이 사이트와 상관없는 자리.
 *
 * 기술 회사의 비기술 공고에도 "Python 경험 우대" 같은 문장이 들어가는 일이 흔해서,
 * 본문 매칭만으로는 안 걸러집니다. 실제로 Neuralink 의 PR 리드와 디자이너가 통과했습니다.
 * Research Scientist 계열은 연구직이라 일부러 남겨둡니다.
 */
const EXCLUDE_TITLE =
  /\b(recruit(er|ing)?|talent|people ops|human resources|^hr\b|communications?|public relations|^pr\b|marketing|sales|account (executive|manager)|business development|legal|counsel|paralegal|finance|accounting|controller|payroll|facilities|workplace|executive assistant|office manager|customer (success|support)|designer|^design\b|ux|ui|brand|content writer|copywriter|physician|nurse|technician,? (assembly|manufacturing))\b/i;

const args = process.argv.slice(2);
const DRY_RUN = args.includes('--dry-run');
const ONLY = args.find((a) => a.startsWith('--only='))?.slice('--only='.length);

// ── 역량 사전 ────────────────────────────────────────────────────────────────

interface SkillInfo {
  id: string;
  name: string;
  aliases: string[];
  category: string;
  /** false 면 역량 '이름'으로는 본문을 찾지 않습니다 (Go 처럼 흔한 단어일 때) */
  matchByName: boolean;
}

/**
 * 윈도우에서 수백 개 파일을 연달아 쓰면 동기화 클라이언트(OneDrive 등)나 백신이
 * 파일을 잠깐 잡아 UNKNOWN(errno -4094) 으로 실패합니다. 잠깐 기다렸다 다시 씁니다.
 * 리눅스 러너에서는 첫 번째 시도에서 끝나므로 비용이 없습니다.
 */
async function writeFileRetrying(path: string, body: string, attempts = 5): Promise<void> {
  for (let i = 1; ; i++) {
    try {
      await writeFile(path, body, 'utf8');
      return;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (i >= attempts || (code !== 'UNKNOWN' && code !== 'EBUSY' && code !== 'EPERM')) throw err;
      await new Promise((r) => setTimeout(r, 150 * i));
    }
  }
}

async function loadSkills(): Promise<SkillInfo[]> {
  const files = (await readdir(SKILLS_DIR)).filter((f) => f.endsWith('.yaml'));
  const out: SkillInfo[] = [];
  for (const file of files) {
    const data = YAML.parse(await readFile(join(SKILLS_DIR, file), 'utf8'));
    out.push({
      id: file.replace(/\.yaml$/, ''),
      name: data.name,
      aliases: data.aliases ?? [],
      category: data.category as string,
      matchByName: data.matchByName ?? true,
    });
  }
  return out;
}

// ── 추론 ─────────────────────────────────────────────────────────────────────

type Level = 'intern' | 'newgrad' | 'junior' | 'mid' | 'senior' | 'research' | 'unknown';

/** 직무명에서 경력 단계를 추측합니다. 확신이 없으면 unknown 을 둡니다. */
function inferLevel(title: string): Level {
  const t = title.toLowerCase();
  if (/\bintern(ship)?\b|인턴/.test(t)) return 'intern';
  if (/post[-\s]?doc|박사후/.test(t)) return 'research';
  if (/\b(research scientist|research engineer|researcher)\b|연구원/.test(t)) return 'research';
  if (/\b(senior|staff|principal|lead|head of|director|sr\.?)\b|시니어/.test(t)) return 'senior';
  if (/\b(new ?grad|entry[-\s]?level|graduate|junior|jr\.?)\b|신입/.test(t)) return 'newgrad';
  return 'unknown';
}

function inferEmploymentType(raw: string | undefined, level: Level): string {
  const t = (raw ?? '').toLowerCase();
  if (level === 'intern' || /intern/.test(t)) return '인턴';
  if (level === 'research') return '연구원';
  if (/contract|temporary|fixed[-\s]?term/.test(t)) return '계약직';
  return '정규직';
}

/**
 * 어느 트랙으로 분류할지 — 회사가 아니라 그 공고에 걸린 역량으로 정합니다.
 * 같은 회사 안에도 신호처리 자리와 순수 백엔드 자리가 같이 있기 때문입니다.
 */
function inferTrack(
  matchedIds: string[],
  byId: Map<string, SkillInfo>,
  fallback: CompanyTarget['track'],
): CompanyTarget['track'] {
  const counts = { signal: 0, ml: 0, data: 0, programming: 0, domain: 0 };
  for (const id of matchedIds) {
    const c = byId.get(id)?.category;
    if (c && c in counts) counts[c as keyof typeof counts]++;
  }
  if (counts.signal + counts.domain >= 2) return 'neuro';
  if (counts.ml >= 2) return 'ml';
  if (counts.data >= 2 && counts.data > counts.programming) return 'data';
  if (counts.programming >= 2) return 'dev';
  return fallback;
}

function slugify(provider: string, token: string, externalId: string): string {
  const safe = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `auto-${safe(provider)}-${safe(token)}-${safe(externalId)}`;
}

/**
 * 중복 판정 키.
 *
 * 같은 자리가 여러 번 올라오는 경우가 실제로 많습니다 — 근무지만 다르게 쪼개 올리거나,
 * 마감 후 다시 올리거나, 나중에 사람인 같은 다른 출처를 붙이면 같은 공고가 양쪽에 잡힙니다.
 * 회사+직무명을 정규화해서 같으면 하나만 남깁니다. 근무지는 일부러 키에서 뺐습니다 —
 * 같은 자리를 서울/판교로 쪼개 올린 걸 둘로 세면 통계가 부풀기 때문입니다.
 */
function dedupeKey(company: string, title: string): string {
  const norm = (x: string) =>
    x
      .toLowerCase()
      .replace(/\(.*?\)|\[.*?\]/g, ' ')            // (계약직), [AI Dept.] 같은 꾸밈말
      .replace(/\b(senior|sr\.?|junior|jr\.?|staff|principal|lead|수석|책임|선임)\b/g, ' ')
      .replace(/[^a-z0-9가-힣]+/g, ' ')
      .trim()
      .replace(/\s+/g, ' ');
  return `${norm(company)}::${norm(title)}`;
}

// ── 기록 ─────────────────────────────────────────────────────────────────────

function toYaml(posting: Record<string, unknown>): string {
  return (
    '# 이 파일은 scripts/collect/run.ts 가 자동으로 만들었습니다.\n' +
    '# 직접 고치면 다음 수집 때 덮어쓰입니다.\n' +
    '# 손으로 관리하고 싶으면 autoCollected 를 false 로 바꾸세요 — 그러면 수집기가 건드리지 않습니다.\n' +
    YAML.stringify(posting, { lineWidth: 100 })
  );
}

/** 자동 수집본이 아닌 파일은 절대 건드리지 않습니다. */
async function isOverwritable(path: string): Promise<boolean> {
  try {
    const existing = YAML.parse(await readFile(path, 'utf8'));
    return existing?.autoCollected === true;
  } catch {
    return true; // 파일이 없으면 새로 쓰면 됩니다.
  }
}

// ── 본체 ─────────────────────────────────────────────────────────────────────

async function main() {
  const skills = await loadSkills();
  const byId = new Map(skills.map((s) => [s.id, s]));
  const terms: SkillTerm[] = buildTerms(skills);

  const targetsRaw = YAML.parse(await readFile(TARGETS_FILE, 'utf8'));
  let targets: CompanyTarget[] = targetsRaw.companies ?? [];
  if (ONLY) targets = targets.filter((t) => t.token === ONLY || t.name === ONLY);

  if (targets.length === 0) {
    console.error('수집 대상이 없습니다. scripts/collect/companies.yaml 을 확인하세요.');
    process.exitCode = 1;
    return;
  }

  console.log(`역량 사전 ${skills.length}개 · 대상 회사 ${targets.length}곳${DRY_RUN ? ' · DRY RUN' : ''}\n`);

  const today = new Date().toISOString().slice(0, 10);
  const seenSlugs = new Set<string>();
  const seenKeys = new Map<string, string>(); // 중복 판정 키 → 먼저 채택된 slug
  let duplicates = 0;
  let written = 0;
  let skipped = 0;
  const failures: string[] = [];

  for (const target of targets) {
    const provider = PROVIDERS[target.ats];
    if (!provider) {
      failures.push(`${target.name}: 알 수 없는 ATS '${target.ats}'`);
      continue;
    }

    let jobs: RawPosting[];
    try {
      jobs = await provider.fetchJobs(target);
    } catch (err) {
      failures.push(`${target.name}: ${(err as Error).message}`);
      continue;
    }

    let kept = 0;
    for (const job of jobs) {
      if (!job.url) continue;
      if (EXCLUDE_TITLE.test(job.title)) {
        skipped++;
        continue;
      }
      const text = htmlToText(job.description);
      const match = matchSkills(text, terms, job.company);

      if (match.score < MIN_SKILL_MATCHES || match.technical < MIN_TECHNICAL_MATCHES) {
        skipped++;
        continue;
      }

      const key = dedupeKey(job.company, job.title);
      if (seenKeys.has(key)) {
        duplicates++;
        continue;
      }

      const level = inferLevel(job.title);
      const facts = extractFacts(text, job.title);
      const role = inferRole(job.title);
      const slug = slugify(job.provider, target.token, job.externalId);
      seenSlugs.add(slug);
      seenKeys.set(key, slug);

      const record = {
        company: job.company,
        title: job.title,
        track: inferTrack([...match.required, ...match.preferred], byId, target.track),
        level,
        employmentType: inferEmploymentType(job.employmentType, level),
        location: job.location,
        source: job.url,
        ...(job.postedAt ? { postedAt: job.postedAt.slice(0, 10) } : {}),
        collectedAt: today,
        status: 'open',
        autoCollected: true,
        collectedFrom: job.provider,
        required: match.required,
        preferred: match.preferred,
        ...(role ? { role } : {}),
        ...(facts.degree ? { degree: facts.degree } : {}),
        ...(facts.phdPreferred ? { phdPreferred: true } : {}),
        ...(facts.yearsMin !== undefined ? { yearsMin: facts.yearsMin } : {}),
        ...(facts.portfolio ? { wantsPortfolio: true } : {}),
        ...(facts.github ? { wantsGithub: true } : {}),
        ...(facts.publications ? { wantsPublications: true } : {}),
        ...(facts.stages.length ? { stages: facts.stages } : {}),
        // rawRequired / rawPreferred 는 일부러 비워둡니다 — 본문을 저장하지 않습니다.
        notes:
          '자동 수집된 공고입니다. 역량은 공고 본문의 문자열 매칭으로 채워졌으므로 ' +
          '사람이 분류한 것만큼 정확하지 않을 수 있습니다. 정확한 내용은 원문을 확인하세요.',
      };

      const path = join(POSTINGS_DIR, `${slug}.yaml`);
      if (!(await isOverwritable(path))) {
        skipped++;
        continue;
      }
      if (!DRY_RUN) await writeFileRetrying(path, toYaml(record));
      written++;
      kept++;
    }

    console.log(
      `  ${target.name.padEnd(22)} ${String(jobs.length).padStart(4)}건 수신 → ${String(kept).padStart(3)}건 채택`,
    );
  }

  // 사라진 공고는 마감으로 바꿉니다. 지우지 않는 이유는 과거 통계가 무너지기 때문입니다.
  let closed = 0;
  if (!DRY_RUN && !ONLY) {
    for (const file of (await readdir(POSTINGS_DIR)).filter((f) => f.startsWith('auto-'))) {
      const slug = file.replace(/\.yaml$/, '');
      if (seenSlugs.has(slug)) continue;
      const path = join(POSTINGS_DIR, file);
      const data = YAML.parse(await readFile(path, 'utf8'));
      if (data?.autoCollected !== true || data.status === 'closed') continue;
      data.status = 'closed';
      await writeFile(path, toYaml(data), 'utf8');
      closed++;
    }
  }

  console.log(
    `\n기록 ${written}건 · 중복 ${duplicates}건 · 건너뜀 ${skipped}건 (역량 ${MIN_SKILL_MATCHES}개 미만, 기술 역량 ${MIN_TECHNICAL_MATCHES}개 미만, 또는 수동 관리본)` +
      (closed ? ` · 마감 처리 ${closed}건` : ''),
  );

  if (failures.length > 0) {
    console.log('\n가져오지 못한 곳:');
    for (const f of failures) console.log(`  - ${f}`);
  }
  if (DRY_RUN) console.log('\nDRY RUN 이라 파일은 쓰지 않았습니다.');
}

await main();
