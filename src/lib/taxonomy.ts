/**
 * 분류 체계와 표시용 라벨.
 * 스키마(content.config.ts)가 값의 집합을 정하고, 여기서 사람이 읽을 이름을 붙입니다.
 */

export type SkillCategory =
  | 'signal'
  | 'ml'
  | 'programming'
  | 'data'
  | 'domain'
  | 'research'
  | 'soft';

export type SkillWeight = 'core' | 'important' | 'nice';
export type TrackId = 'neuro' | 'ml' | 'dev' | 'data';
export type PostingLevel =
  | 'intern'
  | 'newgrad'
  | 'junior'
  | 'mid'
  | 'senior'
  | 'research'
  | 'unknown';
export type PostingStatus = 'open' | 'closed' | 'unknown';

interface CategoryMeta {
  label: string;
  short: string;
  /** global.css 의 --cat-* 토큰 */
  cssVar: string;
  description: string;
}

export const CATEGORY_META: Record<SkillCategory, CategoryMeta> = {
  signal: {
    label: '신호 처리',
    short: '신호',
    cssVar: 'var(--cat-signal)',
    description: '생체·신경 신호를 다루는 기술. 전처리, 필터링, 시간-주파수 분석.',
  },
  ml: {
    label: '머신러닝 · 딥러닝',
    short: 'ML',
    cssVar: 'var(--cat-ml)',
    description: '모델 설계와 학습. 프레임워크 숙련도와 실험 관리를 포함합니다.',
  },
  programming: {
    label: '프로그래밍 · 엔지니어링',
    short: '개발',
    cssVar: 'var(--cat-programming)',
    description: '코드 품질, 버전 관리, 테스트, 배포 등 소프트웨어 기본기.',
  },
  data: {
    label: '데이터',
    short: '데이터',
    cssVar: 'var(--cat-data)',
    description: '수집·저장·가공. SQL, 파이프라인, 대용량 처리.',
  },
  domain: {
    label: '도메인 지식',
    short: '도메인',
    cssVar: 'var(--cat-domain)',
    description: '신경과학·의생명 등 분야 지식. 문제를 제대로 정의하는 데 필요합니다.',
  },
  research: {
    label: '연구 역량',
    short: '연구',
    cssVar: 'var(--cat-research)',
    description: '실험 설계, 통계적 검증, 논문 작성과 발표.',
  },
  soft: {
    label: '협업 · 커뮤니케이션',
    short: '협업',
    cssVar: 'var(--cat-soft)',
    description: '문서화, 리뷰, 비전공자 대상 설명 등 함께 일하는 능력.',
  },
};

export const CATEGORY_ORDER: SkillCategory[] = [
  'signal',
  'ml',
  'programming',
  'data',
  'domain',
  'research',
  'soft',
];

export const WEIGHT_META: Record<SkillWeight, { label: string; description: string }> = {
  core: { label: '핵심', description: '없으면 서류에서 걸러지는 역량' },
  important: { label: '중요', description: '있으면 확실히 유리한 역량' },
  nice: { label: '가점', description: '차별화 요소' },
};

export const LEVEL_META: Record<PostingLevel, string> = {
  intern: '인턴',
  newgrad: '신입',
  junior: '주니어 (1~3년)',
  mid: '미들 (4~8년)',
  senior: '시니어 (9년+)',
  research: '연구직',
  unknown: '경력 미표기',
};

export const STATUS_META: Record<PostingStatus, { label: string; cssVar: string }> = {
  open: { label: '모집 중', cssVar: 'var(--status-good)' },
  closed: { label: '마감', cssVar: 'var(--ink-3)' },
  unknown: { label: '확인 필요', cssVar: 'var(--status-warning)' },
};

export type SourceKind =
  | 'general'
  | 'research'
  | 'company'
  | 'overseas'
  | 'community'
  | 'public';
export type SourceCadence = 'daily' | 'weekly' | 'monthly' | 'occasional';

export const SOURCE_KIND_META: Record<
  SourceKind,
  { label: string; description: string; cssVar: string }
> = {
  research: {
    label: '학계 · 연구소',
    description: '대학 연구실, 출연연, 박사후연구원. 연구직은 여기가 본진입니다.',
    cssVar: 'var(--cat-research)',
  },
  general: {
    label: '종합 채용 플랫폼',
    description: '기업 공고가 모이는 곳. 공고 형식이 정돈되어 있어 데이터로 쓰기 좋습니다.',
    cssVar: 'var(--cat-signal)',
  },
  company: {
    label: '기업 직접',
    description: '회사 채용 페이지. 플랫폼을 거치지 않는 공고가 생각보다 많습니다.',
    cssVar: 'var(--cat-programming)',
  },
  overseas: {
    label: '해외',
    description: '해외 연구직과 글로벌 기업. 국내만 볼 생각이어도 기준점으로 유용합니다.',
    cssVar: 'var(--cat-ml)',
  },
  community: {
    label: '커뮤니티',
    description: '분야 커뮤니티와 메일링 리스트. 공개 게시판보다 빠를 때가 있습니다.',
    cssVar: 'var(--cat-soft)',
  },
  public: {
    label: '공공기관',
    description: '출연연과 공공기관. 법적으로 공고가 의무라 누락이 없습니다.',
    cssVar: 'var(--cat-data)',
  },
};

export const SOURCE_KIND_ORDER: SourceKind[] = [
  'research',
  'general',
  'company',
  'public',
  'overseas',
  'community',
];

export const CADENCE_META: Record<SourceCadence, string> = {
  daily: '매일',
  weekly: '주 1회',
  monthly: '월 1회',
  occasional: '필요할 때',
};

/** base path(`/CareerCompass`)를 붙인 절대 경로를 돌려줍니다. */
export function href(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/+$/, '');
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${base}${clean}` || '/';
}

export function formatDate(date: Date | undefined): string {
  if (!date) return '—';
  return new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}
