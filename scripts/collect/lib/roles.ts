/**
 * 직무 분류.
 *
 * 트랙(neuro/ml/dev/data)은 "어느 방향으로 갈 것인가"이고, 직무는 그 안에서
 * "무슨 자리에 지원하는가"입니다. 같은 ML 트랙 안에서도 리서치 사이언티스트와
 * ML 엔지니어는 요구사항이 전혀 다릅니다 — 전자는 논문, 후자는 프로덕션입니다.
 *
 * 아래 목록은 실제 수집된 공고 제목 분포를 보고 만들었습니다. 상상으로 만든
 * 분류가 아니라, 7천여 건을 훑어서 실제로 존재하는 자리만 남긴 것입니다.
 *
 * 순서가 중요합니다 — 위에서부터 먼저 맞는 것을 씁니다.
 * "Machine Learning Research Scientist" 는 리서치 사이언티스트이지 ML 엔지니어가 아닙니다.
 */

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

/** 위에서부터 먼저 맞는 것을 씁니다. */
const PATTERNS: Array<[RoleId, RegExp]> = [
  // 연구직 — "research" 가 붙으면 엔지니어링 키워드보다 우선합니다.
  ['research-scientist', /\b(research(er)? scientist|applied scientist|research staff|researcher\b|research(er)?, |연구\s?과학자|computational neuroscientist|neuroscientist|associate scientist|statistical genetics|scientist,|\w+ scientist engineer)\b/i],
  ['research-engineer', /\b(research engineer|research manager|연구\s?엔지니어)\b/i],

  // 임상·규제 — 신경신호 쪽에서 실제로 많이 열리는 자리입니다.
  ['clinical-research', /\b(clinical (research|data|trial|study|application)|biostatistician|생물통계|임상|study director|histopathology|regulatory)\b/i],

  // 신호처리 — 신경신호 분석의 본진.
  ['signal-processing', /\b(signal processing|dsp\b|sensor (algorithm|fusion)|algorithm engineer|perception|신호\s?처리|biosignal)\b/i],

  // 인지 도메인
  ['cv-nlp-speech', /\b(computer vision|nlp\b|natural language|speech|audio|asr\b|tts\b|음성|비전)\b/i],

  // ML 일반
  ['ml-engineer', /\b(machine learning|ml engineer|ai engineer|deep learning|mle\b|member of technical staff|post-?training|foundation model|llms?\b|generative ai|모델링?\s?엔지니어|인공지능|\bai\b)\b/i],

  // 데이터
  ['data-engineer', /\b(data engineer(ing)?|data (platform|pipeline|infrastructure)|analytics engineer|데이터\s?(엔지니어|파이프라인))\b/i],
  ['data-scientist', /\b(data scien(tist|ce)|decision scientist|데이터\s?사이언티스트|quantitative (researcher|analyst|user researcher)|econom(ist|etrician))\b/i],
  ['data-analyst', /\b(data analyst|business analyst|analytics (analyst|manager)|데이터\s?분석가|비즈니스\s?분석)\b/i],

  // 인프라
  ['mlops-infra', /\b(mlops|ml (platform|infrastructure)|devops|sre\b|site reliability|platform engineer|infrastructure engineer|cloud engineer|인프라|플랫폼\s?엔지니어)\b/i],

  // 하드웨어 계열
  ['embedded-hardware', /\b(embedded|firmware|hardware|electrical|mechanical|silicon|asic|fpga|robotics|npu|soc\b|임베디드|펌웨어|하드웨어|회로)\b/i],

  ['security', /\b(security|appsec|infosec|cryptograph|보안)\b/i],

  ['solutions-fde', /\b(forward deployed|solutions? (engineer|architect|consultant)|sales engineer|technical (account|support|delivery|architect)|customer engineer|support engineer|professional services|솔루션)\b/i],

  ['qa-test', /\b(qa engineer|quality (assurance|engineer)|test (engineer|automation)|sdet|테스트\s?자동화|품질)\b/i],

  // 일반 개발 — 위에서 안 걸린 것들의 종착지.
  ['frontend-fullstack', /\b(frontend|front-end|full ?stack|web engineer|ui engineer|프론트|풀스택)\b/i],
  ['backend', /\b(backend|back-end|server|api engineer|distributed systems|systems engineer|software engineer|swe\b|백엔드|서버|소프트웨어\s?엔지니어)\b/i],
];

/**
 * 제목에서 직무를 정합니다. 어느 것도 안 맞으면 undefined —
 * 억지로 분류하느니 "미분류"로 두는 편이 낫습니다.
 */
export function inferRole(title: string): RoleId | undefined {
  for (const [id, re] of PATTERNS) {
    if (re.test(title)) return id;
  }
  return undefined;
}
