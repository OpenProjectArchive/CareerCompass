import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'zod';

/** 직무 트랙 식별자 */
export const TRACK_IDS = ['neuro', 'ml', 'dev', 'data'] as const;

/** 역량 분류 */
export const SKILL_CATEGORIES = [
  'signal',      // 생체·신경 신호 처리
  'ml',          // 머신러닝 / 딥러닝
  'programming', // 프로그래밍 · 소프트웨어 엔지니어링
  'data',        // 데이터 엔지니어링 · 분석
  'domain',      // 도메인 지식 (신경과학 등)
  'research',    // 연구 역량 (논문 · 실험설계 · 통계)
  'soft',        // 협업 · 커뮤니케이션
] as const;

/** 역량의 중요도 — 공고 빈도와 별개로 사람이 판단한 값 */
export const SKILL_WEIGHTS = ['core', 'important', 'nice'] as const;

/** 공고를 어디서 찾는가 — 출처의 성격 */
/** 직무. scripts/collect/lib/roles.ts 와 같은 목록을 유지해야 합니다. */
export const ROLE_IDS = [
  'research-scientist',
  'research-engineer',
  'ml-engineer',
  'signal-processing',
  'cv-nlp-speech',
  'data-scientist',
  'data-engineer',
  'data-analyst',
  'mlops-infra',
  'backend',
  'frontend-fullstack',
  'embedded-hardware',
  'security',
  'clinical-research',
  'solutions-fde',
  'qa-test',
] as const;

export type RoleId = (typeof ROLE_IDS)[number];

/** 전형 단계. 공고 본문에 명시된 것만 기록합니다. */
export const STAGES = [
  'coding-test',
  'take-home',
  'system-design',
  'portfolio-review',
  'presentation',
  'onsite',
  'tech-interview',
  'culture-interview',
] as const;

export const SOURCE_KINDS = [
  'general',   // 종합 채용 플랫폼
  'research',  // 학계·연구소 채용
  'company',   // 기업 채용 페이지 직접
  'overseas',  // 해외 연구·취업
  'community', // 분야 커뮤니티·메일링 리스트
  'public',    // 공공기관·출연연
] as const;

const resource = z.object({
  title: z.string(),
  url: z.url(),
  type: z.enum(['course', 'book', 'paper', 'docs', 'dataset', 'tool', 'video', 'article']),
  note: z.string().optional(),
});

/**
 * 역량(skill) — 공고에서 반복적으로 요구되는 능력 하나.
 * 공고는 이 id 를 참조하므로, 표기가 달라도("PyTorch", "파이토치") 한 곳으로 모입니다.
 */
const skills = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/skills' }),
  schema: z.object({
    name: z.string(),
    category: z.enum(SKILL_CATEGORIES),
    weight: z.enum(SKILL_WEIGHTS).default('important'),
    /** 공고 원문에서 이 역량을 가리키는 다른 표현들 */
    aliases: z.array(z.string()).default([]),
    /**
     * 역량 '이름' 자체를 공고 본문에서 찾을지. 이름이 흔한 단어인 경우(Go)
     * 켜두면 오탐이 쏟아지므로 끕니다. 그때는 aliases 만으로 매칭합니다.
     */
    matchByName: z.boolean().default(true),
    summary: z.string(),
    /** 무엇을 어떻게 준비하면 되는지 — 순서대로 */
    howToPrepare: z.array(z.string()).default([]),
    /** 준비됐다고 말할 수 있는 기준 */
    provenBy: z.array(z.string()).default([]),
    resources: z.array(resource).default([]),
    relatedSkills: z.array(reference('skills')).default([]),
  }),
});

/** 직무 트랙 — 역량들을 묶는 상위 단위 */
const tracks = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/tracks' }),
  schema: z.object({
    name: z.string(),
    tagline: z.string(),
    description: z.string(),
    order: z.number().default(99),
    accent: z.string().default('var(--color-accent)'),
    /**
     * 이 트랙 공고를 찾을 때 실제로 검색창에 넣을 말.
     * 직무명이 조직마다 달라서, 한 단어만 쓰면 공고의 절반을 놓칩니다.
     */
    searchKeywords: z.array(z.string()).default([]),
    /** 이 트랙에서 특히 중요한 역량 — 대시보드 상단에 노출 */
    pillars: z.array(reference('skills')).default([]),
    /** 단계별 준비 순서 */
    roadmap: z
      .array(
        z.object({
          phase: z.string(),
          goal: z.string(),
          skills: z.array(reference('skills')).default([]),
          outcome: z.string().optional(),
        }),
      )
      .default([]),
  }),
});

/** 채용공고 — 역량 빈도 통계의 원재료 */
const postings = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/postings' }),
  schema: z.object({
    company: z.string(),
    title: z.string(),
    track: z.enum(TRACK_IDS),
    level: z.enum(['intern', 'newgrad', 'junior', 'mid', 'senior', 'research', 'unknown']),
    employmentType: z.enum(['정규직', '계약직', '인턴', '연구원', '박사후연구원']),
    location: z.string(),
    /** 공고 원문 주소 — 출처 없는 데이터는 넣지 않습니다 */
    source: z.url(),
    postedAt: z.coerce.date().optional(),
    closesAt: z.coerce.date().optional(),
    collectedAt: z.coerce.date(),
    status: z.enum(['open', 'closed', 'unknown']).default('unknown'),
    /**
     * 구조를 보여주기 위한 예시 데이터인지 여부.
     * true 면 화면에 "샘플" 배지가 붙고, 통계에서 제외할 수 있습니다.
     * 실제 공고를 넣을 때는 이 필드를 빼거나 false 로 두세요.
     */
    sample: z.boolean().default(false),
    /**
     * 수집기가 자동으로 만든 공고인지.
     * 자동 수집본은 역량이 문자열 매칭으로 채워져 있어 사람이 고른 것만큼 정확하지 않습니다.
     * 화면에 표시를 남기고, 수집기는 이 값이 true 인 파일만 덮어씁니다.
     */
    autoCollected: z.boolean().default(false),

    // ── 공고 본문에서 뽑아낸 "준비에 필요한 사실" ──────────────────────
    // 전부 문자열 매칭이라 확실하지 않으면 비워둡니다. 빈 값은 "요구 없음"이
    // 아니라 "공고에서 읽어내지 못함"이라는 뜻입니다.
    role: z.enum(ROLE_IDS).optional(),
    degree: z.enum(['bachelor', 'master', 'phd']).optional(),
    phdPreferred: z.boolean().default(false),
    yearsMin: z.number().int().min(0).max(30).optional(),
    wantsPortfolio: z.boolean().default(false),
    wantsGithub: z.boolean().default(false),
    wantsPublications: z.boolean().default(false),
    stages: z.array(z.enum(STAGES)).default([]),
    /** 어느 제공자에서 가져왔는지 (자동 수집본만) */
    collectedFrom: z.string().optional(),
    /** 자격요건에 걸린 역량 */
    required: z.array(reference('skills')).default([]),
    /** 우대사항에 걸린 역량 */
    preferred: z.array(reference('skills')).default([]),
    /** 공고 원문 문장 — 역량으로 환원되지 않는 뉘앙스를 남겨둡니다 */
    rawRequired: z.array(z.string()).default([]),
    rawPreferred: z.array(z.string()).default([]),
    notes: z.string().optional(),
  }),
});

/**
 * 공고를 찾는 곳.
 * 역량 목록이 "무엇을 준비할까"라면, 이쪽은 "어디서 공고를 가져올까"입니다.
 * 이게 없으면 공고 수집이 막히고, 공고가 없으면 나머지 통계가 전부 의미를 잃습니다.
 */
const sources = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/sources' }),
  schema: z.object({
    name: z.string(),
    url: z.url(),
    kind: z.enum(SOURCE_KINDS),
    region: z.enum(['국내', '해외']).default('국내'),
    /** 이 출처가 쓸모 있는 트랙 */
    tracks: z.array(z.enum(TRACK_IDS)).default([]),
    summary: z.string(),
    /** 여기에 실제로 어떤 공고가 올라오는지 */
    whatYouFind: z.string(),
    /** 검색 요령, 알림 설정법 등 실제로 써먹는 방법 */
    tips: z.array(z.string()).default([]),
    /** 얼마나 자주 들여다볼 가치가 있는가 */
    cadence: z.enum(['daily', 'weekly', 'monthly', 'occasional']).default('weekly'),
    /** 이 분야에서 특히 중요한 출처인가 */
    essential: z.boolean().default(false),
  }),
});

export const collections = { skills, tracks, postings, sources };
