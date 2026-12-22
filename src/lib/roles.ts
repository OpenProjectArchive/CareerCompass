import type { RoleId } from '../content.config';

/**
 * 직무별 메타데이터.
 *
 * `summary`, `proves`, `artifacts` 는 데이터가 아니라 편집자의 판단입니다.
 * 공고에서 뽑아낸 숫자(학위 비율, 요구 역량 순위)와 구분해서 보여줘야 합니다 —
 * 전자는 "공고가 이렇게 말한다", 후자는 "그래서 이렇게 준비하라"입니다.
 *
 * artifacts 는 "포트폴리오에 뭘 올릴 것인가"에 대한 답입니다. 막연히
 * "프로젝트를 해보세요"가 아니라, 그 직무의 심사자가 무엇을 보고 판단하는지를
 * 기준으로 적었습니다.
 */

export interface PortfolioArtifact {
  /** 만들 것 */
  title: string;
  /** 이게 무엇을 증명하는가 — 심사자 관점 */
  proves: string;
  /** 현실적인 소요 */
  effort: '주말 한 번' | '2~3주' | '1~2개월' | '3개월 이상';
}

export interface RoleMeta {
  name: string;
  /** 한 줄 정의 */
  tagline: string;
  /** 이 직무가 실제로 하는 일 */
  summary: string;
  /** 서류에서 떨어지는 가장 흔한 이유 */
  commonReject: string;
  /** 포트폴리오에 올릴 것 */
  artifacts: PortfolioArtifact[];
  /** 이력서에서 이것부터 본다 */
  resumeFocus: string[];
}

export const ROLE_META: Record<RoleId, RoleMeta> = {
  'research-scientist': {
    name: '리서치 사이언티스트',
    tagline: '새로운 방법을 제안하고 검증하는 자리',
    summary:
      '문제를 정의하고 가설을 세워 검증합니다. 코드는 수단이고 결과물은 논문이나 기술 리포트입니다. 박사 학위를 요구하는 비율이 가장 높은 직무이고, 요구하지 않더라도 "논문 실적에 준하는 결과"를 봅니다.',
    commonReject:
      '프로젝트는 많은데 "무엇이 새로운가"에 답하지 못하는 경우. 구현 능력이 아니라 문제 정의 능력을 보는 자리입니다.',
    artifacts: [
      {
        title: '1저자 논문 또는 아카이브 프리프린트',
        proves: '문제를 끝까지 밀어붙여 검증 가능한 결론을 낸 적이 있다',
        effort: '3개월 이상',
      },
      {
        title: '기존 논문 재현 리포트 (코드 + 실패한 부분 기록)',
        proves: '논문을 읽고 실제로 돌려본다. 재현이 안 된 지점을 적는 게 핵심입니다',
        effort: '2~3주',
      },
      {
        title: '방법 비교 벤치마크 — 같은 데이터에 3~4가지 방법, 통계 검정 포함',
        proves: '"좋아 보인다"가 아니라 유의미한 차이인지 따질 줄 안다',
        effort: '1~2개월',
      },
    ],
    resumeFocus: [
      '논문·프리프린트 (1저자 여부를 명시)',
      '학회 발표 이력',
      '문제 정의 → 접근 → 결과를 한 줄로 요약한 프로젝트 설명',
    ],
  },

  'research-engineer': {
    name: '리서치 엔지니어',
    tagline: '연구를 돌아가게 만드는 자리',
    summary:
      '연구자가 쓸 실험 인프라와 학습 파이프라인을 만듭니다. 논문을 쓰는 자리는 아니지만 논문을 읽고 구현할 수 있어야 합니다. 리서치와 엔지니어링 사이에서 가장 수요가 꾸준한 자리입니다.',
    commonReject:
      '모델은 돌리는데 대규모 학습 경험이나 실험 관리 경험이 없는 경우. 주피터 노트북만 있으면 약합니다.',
    artifacts: [
      {
        title: '논문 구현 + 학습 코드 공개 (설정 파일, 재현 스크립트 포함)',
        proves: '남이 돌릴 수 있는 코드를 쓴다',
        effort: '2~3주',
      },
      {
        title: '실험 추적이 붙은 프로젝트 (W&B·MLflow, 실패 실험 포함)',
        proves: '실험을 관리한다. 성공만 보여주는 저장소보다 신뢰를 얻습니다',
        effort: '2~3주',
      },
      {
        title: '분산 학습 또는 추론 최적화 사례 (전후 수치 기록)',
        proves: '스케일을 다뤄봤다',
        effort: '1~2개월',
      },
    ],
    resumeFocus: [
      '다룬 데이터·모델 규모를 숫자로',
      '속도·비용 개선 수치',
      '공개 저장소 링크',
    ],
  },

  'ml-engineer': {
    name: 'ML 엔지니어',
    tagline: '모델을 제품에 넣고 유지하는 자리',
    summary:
      '학습된 모델을 서비스에 올리고, 데이터가 바뀌어도 망가지지 않게 유지합니다. 수집된 공고 중 가장 수가 많은 직무이고, 요구 역량이 ML과 소프트웨어 엔지니어링 양쪽에 걸쳐 있습니다.',
    commonReject:
      '캐글 노트북만 있는 경우. 모델 정확도보다 "장애가 났을 때 어떻게 되는가"를 봅니다.',
    artifacts: [
      {
        title: '엔드투엔드 서비스 — 데이터 수집부터 API까지, 실제 배포',
        proves: '모델이 아니라 시스템을 만들 줄 안다',
        effort: '1~2개월',
      },
      {
        title: '모델 성능 모니터링 대시보드 (데이터 드리프트 감지 포함)',
        proves: '배포 후를 생각한다. 이걸 가진 지원자가 드뭅니다',
        effort: '2~3주',
      },
      {
        title: '추론 비용·지연 최적화 기록 (양자화, 배치, 캐싱 전후 비교)',
        proves: '프로덕션 제약을 이해한다',
        effort: '2~3주',
      },
    ],
    resumeFocus: [
      '서비스 규모 (QPS, 데이터 크기, 사용자 수)',
      '지연·비용 개선 수치',
      '장애 대응 경험',
    ],
  },

  'signal-processing': {
    name: '신호처리 엔지니어',
    tagline: '센서에서 나온 raw 신호를 쓸 수 있게 만드는 자리',
    summary:
      '뇌파·근전도·심전도·오디오·레이더 등 시계열 신호를 전처리하고 특징을 뽑습니다. 신경신호 분석 전공자가 가장 직접적으로 갈 수 있는 자리이고, 자율주행·오디오 쪽에도 같은 역량으로 지원할 수 있습니다.',
    commonReject:
      '딥러닝만 하고 신호 자체를 모르는 경우. 필터 설계, 샘플링, 위상 왜곡을 물어봅니다.',
    artifacts: [
      {
        title: '공개 데이터셋 전처리 파이프라인 (BCI Competition, TUH EEG, PhysioNet)',
        proves: '실제 잡음이 있는 데이터를 다뤄봤다',
        effort: '2~3주',
      },
      {
        title: '실시간 처리 데모 — 인과 필터만 사용, 지연 측정치 기록',
        proves: '오프라인 분석과 실시간의 차이를 안다. 이게 결정적인 차별점입니다',
        effort: '1~2개월',
      },
      {
        title: '아티팩트 제거 비교 (ICA vs ASR vs 회귀) — 같은 데이터, 정량 지표',
        proves: '방법을 고를 줄 안다',
        effort: '2~3주',
      },
    ],
    resumeFocus: [
      '다룬 신호 종류와 샘플링레이트',
      '실시간 처리 경험 여부와 달성 지연',
      '사용한 공개 데이터셋 이름',
    ],
  },

  'cv-nlp-speech': {
    name: '비전 · 음성 · 자연어',
    tagline: '특정 모달리티를 깊게 파는 자리',
    summary:
      '이미지·음성·텍스트 중 하나에 특화합니다. 신호처리와 가까운 쪽은 음성이고, 시계열 경험이 그대로 전이됩니다.',
    commonReject: '사전학습 모델 파인튜닝 경험만 있고 데이터 자체를 다뤄본 적이 없는 경우.',
    artifacts: [
      {
        title: '데이터 수집·정제부터 한 프로젝트',
        proves: '모델 전에 데이터가 중요하다는 걸 안다',
        effort: '1~2개월',
      },
      {
        title: '모델 실패 사례 분석 (어떤 입력에서 왜 틀리는가)',
        proves: '정확도 숫자 너머를 본다',
        effort: '2~3주',
      },
    ],
    resumeFocus: ['모달리티 특화 깊이', '데이터셋 규모', '평가 지표 선택 이유'],
  },

  'data-scientist': {
    name: '데이터 사이언티스트',
    tagline: '숫자로 의사결정을 바꾸는 자리',
    summary:
      '지표를 정의하고 실험을 설계해서 "그래서 뭘 해야 하는가"에 답합니다. ML 엔지니어와 달리 통계와 비즈니스 해석이 중심입니다. A/B 테스트 설계 능력을 반드시 봅니다.',
    commonReject:
      '모델링은 하는데 "이 결과로 무슨 결정을 내릴 수 있나"에 답하지 못하는 경우.',
    artifacts: [
      {
        title: 'A/B 테스트 설계서 — 표본 크기 계산, 다중검정 보정 포함',
        proves: '실험을 설계할 줄 안다. 이걸 요구하는 공고가 많습니다',
        effort: '주말 한 번',
      },
      {
        title: '공개 데이터 분석 리포트 — 질문 → 분석 → 권고 구조',
        proves: '분석이 아니라 결론을 낸다',
        effort: '2~3주',
      },
      {
        title: '인과추론 사례 (DID, 성향점수매칭 등)',
        proves: '상관과 인과를 구분한다',
        effort: '2~3주',
      },
    ],
    resumeFocus: [
      '내가 바꾼 의사결정과 그 영향',
      '다룬 실험 수와 규모',
      'SQL 숙련도 (거의 모든 공고가 요구)',
    ],
  },

  'data-engineer': {
    name: '데이터 엔지니어',
    tagline: '데이터가 흐르게 만드는 자리',
    summary:
      '수집·적재·변환 파이프라인을 만들고 운영합니다. 분석가와 ML 엔지니어가 쓸 데이터를 제때 정확하게 공급하는 게 일입니다.',
    commonReject: '배치 파이프라인만 해보고 데이터 품질·스키마 변경 대응 경험이 없는 경우.',
    artifacts: [
      {
        title: '오케스트레이션이 붙은 파이프라인 (Airflow·Dagster, 재시도·멱등성 포함)',
        proves: '실패를 전제로 설계한다',
        effort: '1~2개월',
      },
      {
        title: '데이터 품질 테스트 (dbt test, Great Expectations)',
        proves: '조용히 틀린 데이터를 막을 줄 안다',
        effort: '2~3주',
      },
    ],
    resumeFocus: ['처리 데이터 규모', '파이프라인 안정성 수치', '비용 최적화 사례'],
  },

  'data-analyst': {
    name: '데이터 분석가',
    tagline: '질문에 빠르게 답하는 자리',
    summary:
      '사업 쪽 질문을 SQL과 시각화로 풉니다. 데이터 사이언티스트보다 속도와 커뮤니케이션 비중이 큽니다.',
    commonReject: '차트는 예쁜데 "그래서 뭘 하라는 건지"가 없는 경우.',
    artifacts: [
      {
        title: '대시보드 하나 — 누가 어떤 결정을 할 때 보는지 명시',
        proves: '사용자를 생각하고 만든다',
        effort: '2~3주',
      },
      {
        title: 'SQL 문제 풀이 기록 (윈도우 함수, CTE 중심)',
        proves: '기본기. 거의 모든 공고가 SQL을 요구합니다',
        effort: '주말 한 번',
      },
    ],
    resumeFocus: ['SQL', '대시보드 사용자 수', '분석이 바꾼 결정'],
  },

  'mlops-infra': {
    name: 'MLOps · 인프라',
    tagline: '학습과 배포가 돌아가는 바닥을 까는 자리',
    summary:
      'GPU 클러스터, 학습 스케줄링, 모델 서빙, CI/CD를 담당합니다. ML을 알면서 인프라를 하는 사람이 드물어 희소성이 있습니다.',
    commonReject: '쿠버네티스 튜토리얼 수준에서 멈춘 경우. 장애 대응 경험을 봅니다.',
    artifacts: [
      {
        title: '모델 서빙 인프라 구축 (오토스케일링, 카나리 배포)',
        proves: '운영을 안다',
        effort: '1~2개월',
      },
      {
        title: 'IaC 로 재현 가능한 학습 환경 (Terraform·Helm)',
        proves: '손으로 안 만든다',
        effort: '2~3주',
      },
    ],
    resumeFocus: ['운영한 클러스터 규모', '가용성 수치', '비용 절감액'],
  },

  backend: {
    name: '백엔드 엔지니어',
    tagline: '서버와 데이터 흐름을 책임지는 자리',
    summary:
      '수집된 공고 중 두 번째로 많습니다. 연구 배경으로 개발 직군에 지원할 때 가장 흔한 탈락 지점은 코딩테스트입니다 — 실력이 없어서가 아니라 준비를 안 해서인 경우가 대부분입니다.',
    commonReject: '코딩테스트 탈락. 그리고 시스템 설계 질문에 답을 못 하는 경우.',
    artifacts: [
      {
        title: '코딩테스트 준비 기록 — 백준·프로그래머스·LeetCode 꾸준히',
        proves: '통과 가능한 상태. 포트폴리오라기보다 입장권입니다',
        effort: '3개월 이상',
      },
      {
        title: '실제 배포된 API 서비스 (인증, 테스트, 문서 포함)',
        proves: '혼자 끝까지 만들 수 있다',
        effort: '1~2개월',
      },
      {
        title: '부하 테스트 기록 + 병목 개선',
        proves: '성능을 숫자로 말한다',
        effort: '2~3주',
      },
    ],
    resumeFocus: ['처리량·지연 수치', '테스트 커버리지', '코딩테스트 통과 가능 여부'],
  },

  'frontend-fullstack': {
    name: '프론트엔드 · 풀스택',
    tagline: '사용자가 보는 것까지 만드는 자리',
    summary: '화면과 서버를 모두 다룹니다. 연구 쪽에서는 실험 도구나 시각화를 만드는 역할로 열립니다.',
    commonReject: '토이 프로젝트만 있고 실사용자가 없는 경우.',
    artifacts: [
      {
        title: '실제 사용자가 있는 서비스 (사용 통계 공개)',
        proves: '만들고 끝이 아니라 운영한다',
        effort: '1~2개월',
      },
      {
        title: '접근성·성능 개선 전후 기록 (Lighthouse 점수)',
        proves: '품질 기준이 있다',
        effort: '2~3주',
      },
    ],
    resumeFocus: ['실사용자 수', '성능 지표', '디자인 협업 경험'],
  },

  'embedded-hardware': {
    name: '임베디드 · 하드웨어',
    tagline: '물리 장치 위에서 돌아가게 만드는 자리',
    summary:
      '신경신호 쪽에서는 측정 장비와 자극기 펌웨어가 여기입니다. 신호처리와 붙어 있어 전공자에게 접근성이 좋습니다.',
    commonReject: '시뮬레이션만 하고 실제 보드를 안 만져본 경우.',
    artifacts: [
      {
        title: '직접 만든 측정 장치 (회로도, 펌웨어, 측정 결과 공개)',
        proves: '물건을 완성한다',
        effort: '1~2개월',
      },
      {
        title: '실시간 제약 하 신호처리 구현 (MCU·DSP, 지연·메모리 기록)',
        proves: '제약 조건에서 설계한다',
        effort: '1~2개월',
      },
    ],
    resumeFocus: ['다룬 MCU·플랫폼', '달성한 지연·전력', '실측 데이터'],
  },

  security: {
    name: '보안 엔지니어',
    tagline: '깨뜨리고 막는 자리',
    summary: '취약점을 찾고 방어를 설계합니다. 의료기기·개인정보를 다루는 신경기술 회사에서 수요가 있습니다.',
    commonReject: '자격증만 있고 실제로 뭘 찾아본 적이 없는 경우.',
    artifacts: [
      {
        title: 'CTF 기록 또는 버그바운티 제보 이력',
        proves: '실제로 찾아낸다',
        effort: '3개월 이상',
      },
      {
        title: '취약점 분석 리포트 (공개 소프트웨어 대상, 책임 공개 절차 준수)',
        proves: '분석하고 문서화한다',
        effort: '2~3주',
      },
    ],
    resumeFocus: ['CTF 순위', '제보 이력', '다룬 영역'],
  },

  'clinical-research': {
    name: '임상 · 연구운영',
    tagline: '사람 대상 연구를 설계하고 굴리는 자리',
    summary:
      '임상시험 설계, IRB, 데이터 관리, 규제 대응을 합니다. 신경기술 회사에 의외로 많이 열리고, 연구실 경험이 직접 통하는 자리입니다.',
    commonReject: '분석은 하는데 규제·윤리 절차를 모르는 경우.',
    artifacts: [
      {
        title: 'IRB 신청서 작성 경험 (연구계획서, 동의서 포함)',
        proves: '절차를 안다. 실제로 해본 사람이 적습니다',
        effort: '2~3주',
      },
      {
        title: '임상 데이터 분석 (사전 등록된 분석 계획 포함)',
        proves: '사후 짜맞추기를 안 한다',
        effort: '1~2개월',
      },
    ],
    resumeFocus: ['참여한 연구의 피험자 수', 'IRB·규제 경험', 'GCP 교육 이수 여부'],
  },

  'solutions-fde': {
    name: '솔루션 · FDE',
    tagline: '고객 현장에서 기술을 붙이는 자리',
    summary:
      '고객사에 들어가서 제품을 실제 문제에 맞춥니다. 기술력과 커뮤니케이션을 같이 봅니다. AI 회사들이 최근 많이 뽑는 자리입니다.',
    commonReject: '기술만 있고 설명을 못 하는 경우, 반대로 말만 잘하고 구현을 못 하는 경우.',
    artifacts: [
      {
        title: '기술 블로그 — 복잡한 걸 쉽게 설명한 글 몇 편',
        proves: '설명할 줄 안다. 이 직무에서 가장 효율적인 포트폴리오입니다',
        effort: '2~3주',
      },
      {
        title: '데모 또는 PoC (고객 시나리오 가정)',
        proves: '제품 관점으로 생각한다',
        effort: '2~3주',
      },
    ],
    resumeFocus: ['고객 대면 경험', '발표·교육 경험', '구현 능력 증거'],
  },

  'qa-test': {
    name: 'QA · 테스트',
    tagline: '깨지는 걸 먼저 찾는 자리',
    summary: '테스트를 설계하고 자동화합니다. 의료기기 쪽은 검증 문서가 규제 요건이라 수요가 꾸준합니다.',
    commonReject: '수동 테스트만 하고 자동화 경험이 없는 경우.',
    artifacts: [
      {
        title: '테스트 자동화 프레임워크 구축 (CI 연동)',
        proves: '반복을 없앤다',
        effort: '1~2개월',
      },
      {
        title: '버그 리포트 모음 (재현 절차가 명확한 것)',
        proves: '좋은 리포트를 쓴다',
        effort: '주말 한 번',
      },
    ],
    resumeFocus: ['자동화 비율', '찾은 결함 수', '규제 검증 경험'],
  },
};

export const ROLE_ORDER = Object.keys(ROLE_META) as RoleId[];

export const DEGREE_META = {
  bachelor: { label: '학사', note: '학사 이상이면 지원 가능' },
  master: { label: '석사', note: '석사 이상을 요구' },
  phd: { label: '박사', note: '박사 학위를 요구' },
} as const;

export const STAGE_META = {
  'coding-test': { label: '코딩테스트', note: '알고리즘 문제 풀이' },
  'take-home': { label: '과제 전형', note: '기한 내 제출하는 구현 과제' },
  'system-design': { label: '시스템 설계', note: '아키텍처 설계 면접' },
  'portfolio-review': { label: '포트폴리오 심사', note: '제출물 기반 평가' },
  presentation: { label: '발표 전형', note: '연구·과제 발표' },
  onsite: { label: '온사이트', note: '현장 종합 면접' },
  'tech-interview': { label: '기술 면접', note: '' },
  'culture-interview': { label: '컬처핏 면접', note: '' },
} as const;
