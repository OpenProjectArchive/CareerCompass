# CareerCompass

채용공고에서 요구 역량을 뽑아내 **무엇을 먼저 준비할지** 우선순위를 정하는 사이트.
신경 신호 분석(EEG·MEG·BCI)을 중심으로 AI/ML, 개발, 데이터 직군을 다룹니다.

> 🔗 https://openprojectarchive.github.io/CareerCompass

---

## 왜 만들었나

공고를 하나씩 읽으면 "이것도 해야 하고 저것도 해야 할 것 같다"로 끝납니다.
여러 공고를 모아놓고 **반복되는 것**을 세면 우선순위가 보입니다.
이 저장소는 그 계산을 자동으로 해줍니다.

- 공고 YAML을 추가한다 → 역량 빈도가 다시 계산된다
- 자격요건에 걸린 것과 우대사항에 걸린 것을 **나눠서** 센다
- 각 역량에는 "어떻게 준비하는가"와 "준비됐다는 증거는 무엇인가"가 붙어 있다
- 체크리스트에서 이미 되는 것을 체크하면 **남은 것만** 보인다

## 화면

| 경로 | 내용 |
|---|---|
| `/` | 대시보드 — 역량 빈도, 분류 분포, 트랙 요약 |
| `/tracks/{id}` | 트랙별 준비 로드맵 (`neuro`, `ml`, `dev`, `data`) |
| `/skills` · `/skills/{id}` | 역량 목록과 상세 (준비 방법, 자료, 이 역량을 요구한 공고) |
| `/postings` · `/postings/{id}` | 공고 목록과 상세 (원문 요구사항 + 정리된 역량) |
| `/sources` | **공고를 어디서 찾나** — 출처별 특징, 검색 요령, 트랙별 검색어 |
| `/checklist` | 갭 체크리스트 — 진척도와 "다음에 할 것" |

### 공고 찾는 곳에 대해

신경신호 분야는 공고가 한 군데 모여 있지 않습니다. 연구실 자리는 BRIC에,
의료기기 회사는 사람인에, 스타트업은 원티드에, 해외 포닥은 NeuroJobs에 있습니다.
`/sources`에 18곳을 분류하고 각각 **어떤 공고가 올라오는지**와 **검색 요령**을
정리해두었습니다.

특히 신경 쓴 것:

- **검색어 목록** — 같은 일을 "뇌파", "생체신호", "신경공학", "biosignal"로 다르게 부릅니다. 한 단어로 검색하면 절반을 놓칩니다.
- **연구실 직접 접촉** — 연구직에서 가장 중요한데 가장 자주 빠지는 경로입니다. 공고로 나오기 전에 채워지는 자리가 많습니다.

## 로컬 실행

```bash
npm install
npm run dev     # http://localhost:4321/CareerCompass
```

| 명령 | 하는 일 |
|---|---|
| `npm run dev` | 개발 서버 |
| `npm run build` | `dist/` 로 정적 빌드 |
| `npm run preview` | 빌드 결과 미리보기 |
| `npm run check` | 타입·스키마 검사 |

## 데이터 추가하기

모든 내용은 `src/content/` 아래 YAML 파일입니다. **파일을 추가하면 통계가 다시 계산됩니다.**
스키마는 [`src/content.config.ts`](src/content.config.ts)에 정의되어 있고, 필드가 빠지면
빌드가 실패하므로 데이터가 조용히 썩지 않습니다.

### 공고 추가 — `src/content/postings/<슬러그>.yaml`

파일 이름이 그대로 URL이 됩니다.

```yaml
company: 회사 이름
title: 직무명
track: neuro            # neuro | ml | dev | data
level: newgrad          # intern | newgrad | junior | mid | senior | research
employmentType: 정규직   # 정규직 | 계약직 | 인턴 | 연구원 | 박사후연구원
location: 서울 강남구
source: https://...     # 공고 원문 주소 — 필수
postedAt: 2026-12-01
closesAt: 2027-01-15    # 없으면 생략
collectedAt: 2026-12-22
status: open            # open | closed | unknown

# 역량 id (= src/content/skills/ 의 파일 이름). 없는 id 를 쓰면 빌드가 실패합니다.
required: [eeg-preprocessing, mne-python, python]
preferred: [deep-learning-eeg, paper-writing]

# 공고 원문 문장 — 역량으로 환원되지 않는 뉘앙스를 남겨둡니다
rawRequired:
  - EEG 신호 전처리 및 분석 경험
rawPreferred:
  - 관련 분야 논문 게재 실적
```

### 역량 추가 — `src/content/skills/<슬러그>.yaml`

```yaml
name: 표시할 이름
category: signal        # signal | ml | programming | data | domain | research | soft
weight: core            # core | important | nice
aliases: [공고에서, 달리, 쓰이는, 표현]
summary: 한두 문장 설명.
howToPrepare:
  - 구체적인 준비 행동. 순서대로.
provenBy:
  - 이력서와 면접에서 내놓을 수 있는 형태의 증거
resources:
  - title: 자료 이름
    url: https://...
    type: docs          # course | book | paper | docs | dataset | tool | video | article
    note: 한 줄 코멘트    # 선택
relatedSkills: [다른-역량-id]
```

### 출처 추가 — `src/content/sources/<슬러그>.yaml`

```yaml
name: 사이트 이름
url: https://...
kind: research          # general | research | company | overseas | community | public
region: 국내            # 국내 | 해외
tracks: [neuro, ml]     # 이 출처가 쓸모 있는 트랙
essential: true         # 이 분야에서 반드시 봐야 하는 곳이면 true
cadence: weekly         # daily | weekly | monthly | occasional
summary: 한두 문장 설명.
whatYouFind: 여기에 실제로 어떤 공고가 올라오는지.
tips:
  - 검색 요령, 알림 설정법 등 실제로 써먹는 방법
```

### 트랙 수정 — `src/content/tracks/<id>.yaml`

로드맵 단계와 각 단계의 역량, 그 단계가 끝났다는 증거(`outcome`),
그리고 그 트랙 공고를 찾을 때 쓸 `searchKeywords`를 정의합니다.

## 공고 자동 수집

```bash
node scripts/collect/run.ts --dry-run   # 기록하지 않고 결과만 확인
node scripts/collect/run.ts             # 실제 수집
node scripts/collect/run.ts --only=neuralink
```

매일 한 번 GitHub Actions가 돌려서 변경분을 커밋합니다
([`.github/workflows/collect.yml`](.github/workflows/collect.yml)).

### 공고에서 무엇을 뽑아내나

역량만 뽑으면 "뭘 공부할지"까지밖에 못 알려줍니다. 서류와 포트폴리오를 준비하려면
그 이상이 필요해서, 본문에서 아래를 같이 추출합니다
([`lib/extract.ts`](scripts/collect/lib/extract.ts)):

| 항목 | 쓰임 |
|---|---|
| `degree` | 요구 학위. 박사 "우대"는 요구로 세지 않습니다 |
| `yearsMin` | 최소 경력. 제목이 인턴·신입이면 0 |
| `wantsPortfolio` / `wantsGithub` / `wantsPublications` | 제출물 요구 |
| `stages` | 코딩테스트·과제전형 등 본문에 적힌 전형 단계 |
| `role` | 직무 16종 중 하나 ([`lib/roles.ts`](scripts/collect/lib/roles.ts)) |

값이 비어 있으면 "요구 없음"이 아니라 **"공고에서 읽어내지 못함"**입니다.
확실하지 않으면 추측하지 않고 비워둡니다 — 틀린 값보다 빈 값이 낫습니다.

전형 단계는 특히 커버리지가 낮습니다. 대부분의 공고가 절차를 본문에 안 적기 때문이고,
이건 수집기의 한계가 아니라 공고 자체의 한계입니다.

### 중복 제거

같은 자리를 근무지별로 쪼개 올리거나 마감 후 다시 올리는 경우가 많습니다. 회사명과
직무명을 정규화해서(괄호·직급어 제거) 같으면 하나만 남깁니다. 근무지는 일부러 키에서
뺐습니다 — 같은 자리를 서울/판교로 나눠 올린 걸 둘로 세면 통계가 부풀기 때문입니다.
나중에 사람인 같은 다른 출처를 붙여도 같은 로직이 그대로 동작합니다.

### 어디서 가져오나

**ATS 공개 채용보드 API** — Greenhouse, Lever, Ashby. 회사가 자기 채용 페이지를
임베드하라고 공개해둔 엔드포인트입니다. 인증이 없고, 문서화되어 있고, 공고를
퍼뜨리는 게 원래 목적입니다. 로그인을 우회하거나 차단을 뚫는 종류가 아닙니다.

대상 회사는 [`scripts/collect/companies.yaml`](scripts/collect/companies.yaml)에 있습니다.
회사 채용 페이지 주소에서 토큰을 알아낼 수 있습니다:

| 주소 | `ats` | `token` |
|---|---|---|
| `job-boards.greenhouse.io/<token>` | `greenhouse` | 주소의 그 부분 |
| `jobs.lever.co/<token>` | `lever` | 〃 |
| `jobs.ashbyhq.com/<token>` | `ashby` | 〃 |

> ⚠️ **동명이인 주의.** 토큰이 응답한다고 그 회사가 아닙니다. 실제로 `ashby/kernel`은
> 뉴로테크 Kernel이 아니라 AI 영업 에이전트 회사였고, `ashby/brainco`는 BCI 회사가
> 아니라 동명의 AI 컨설팅 회사였습니다. 추가 전에 공고 제목을 눈으로 확인하세요.

### 무엇을 저장하지 않나

**공고 본문은 저장하지 않습니다.** 본문은 역량을 뽑아내는 데만 쓰고 버립니다.
남기는 건 회사·직무명·근무지·원문 링크·추출된 역량 id 뿐입니다.

이 사이트는 구인 게시판이 아니라 역량 통계를 내는 곳이고, 남의 공고 본문을
공개 사이트에 그대로 올리는 건 재배포이기 때문입니다.

### 역량은 어떻게 뽑나

각 역량 YAML의 `aliases`가 그대로 사전이 됩니다. 공고가 "파이토치"라 쓰든
"PyTorch"라 쓰든 한 역량으로 모입니다. 걸러내는 조건은 세 가지입니다:

1. 직무명이 비기술 직군(영업·마케팅·법무 등)이면 제외
2. 역량이 3개 미만이면 제외
3. 그중 **기술 분류**(신호·ML·개발·데이터·도메인)가 2개 미만이면 제외

3번이 중요합니다. AI 회사의 "About us"에는 거의 반드시 machine learning이 들어 있어서,
이 조건이 없으면 그 회사 임상 운영직까지 ML 공고로 잡힙니다. 실제로 그랬습니다.

**이건 문자열 매칭이지 이해가 아닙니다.** "PyTorch 경험 없어도 됩니다" 같은 문장도
PyTorch로 잡힙니다. 그래서 자동 수집본에는 화면에 "자동 수집" 표시가 붙습니다.
특정 공고를 손으로 다듬고 싶으면 그 파일의 `autoCollected`를 `false`로 바꾸세요 —
수집기가 더 이상 건드리지 않습니다.

### 국내 공고는?

국내에도 Greenhouse 를 쓰는 회사가 있어서 **사람인 API 없이도 자동으로 들어옵니다** —
퓨리오사AI·쿠팡·크래프톤·몰로코·당근·센드버드가 지금 수집 대상이고, 전체 공고의 절반이 넘습니다.

다만 국내 채용시장 전체에서 보면 아주 일부입니다. 대부분의 국내 기업은 자사 채용 페이지나
사람인·원티드만 쓰고, 거기엔 자동으로 닿을 방법이 제한적입니다.

| 사이트 | 자동 수집 | 근거 |
|---|---|---|
| **사람인** | 공식 오픈 API 있음 | `oapi.saramin.co.kr` — "이용신청 및 승인 과정을 거친 후 사용". 액세스 키 발급 필요 |
| **LinkedIn** | 불가 | 아래 참조 |
| 원티드 · 잡코리아 | 불가 | 공개 API 없음 |
| BRIC · 하이브레인넷 | 불가 | 공개 API 없음 |
| Adzuna | 부적합 | 무료 키는 있으나 약관상 "publish figures derived from our listings" 는 상용 라이선스 대상 — 이 사이트가 하는 일이 정확히 그것입니다 |

사람인 키를 발급받으면 국내 커버리지가 크게 늘어납니다. 발급 후
`SARAMIN_ACCESS_KEY` 를 저장소 시크릿에 넣으면 수집기에 연결할 수 있습니다.

### LinkedIn 은 왜 안 되나

**공고를 읽어올 공식 경로가 없고, 약관이 자동 접근을 금지합니다.**

이용약관(2025-11-03 발효) 8.2 항:
- 8.2(2) 소프트웨어·스크립트·로봇 등으로 *"to scrape or copy the Services"*
- 8.2(13) *"Use bots or other unauthorized automated methods"*
- 8.2(4) *"without the consent of the content owner"* 데이터를 복사·배포하는 행위

LinkedIn API 중 승인 없이 쓸 수 있는 건 프로필·이메일·공유뿐이고
(*"Open Permissions are the only permissions that are available to all developers"*),
**공고를 읽는 API 는 공개·파트너 어느 쪽에도 없습니다.**
Talent Solutions 의 Job Posting API 는 *"post jobs directly to LinkedIn"* —
공고를 **넣는** 쪽이지 빼오는 쪽이 아닙니다. 그나마 파트너 승인 전용입니다.

**그런데 대부분 우회할 필요가 없습니다.** LinkedIn 은 유통 채널이지 원본이 아닙니다.
테크 기업 공고는 보통 그 회사의 ATS(Greenhouse/Lever/Ashby)에 원본이 있고,
이 수집기는 그 원본을 직접 가져옵니다. LinkedIn 에서 본 회사가 있으면
그 회사의 채용 페이지 주소를 확인해서 `companies.yaml` 에 추가하는 게
빠르고 합법적이고 데이터도 더 깨끗합니다.

### ⚠️ 샘플 데이터

`sample-*.yaml` 공고 6건은 **실제 채용공고가 아니라 구조를 보여주기 위한 예시**입니다.
회사명과 출처 링크(`example.com`)가 모두 가상이고, 화면에도 "샘플" 배지가 붙습니다.
실제 공고를 넣기 시작하면 지우세요.

```bash
rm src/content/postings/sample-*.yaml
```

## 배포

`main` 브랜치에 푸시하면 GitHub Actions가 빌드해서 Pages로 배포합니다
([`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)).

처음 한 번만 설정이 필요합니다 — 저장소 **Settings → Pages → Source**를
**GitHub Actions**로 바꾸세요.

### 커스텀 도메인을 붙인다면

[`astro.config.mjs`](astro.config.mjs)에서:

```js
site: 'https://your-domain.com',
base: '/',
```

## 기술 스택

- **[Astro](https://astro.build/)** — 콘텐츠 중심 정적 사이트. 인터랙티브한 부분만 React 아일랜드로 보내므로 대부분의 페이지가 JS 없이 뜹니다.
- **React 19** — 필터·검색·체크리스트 세 군데만 사용
- **Tailwind CSS v4** — 색·여백·활자는 전부 [`src/styles/global.css`](src/styles/global.css)의 디자인 토큰에서만 가져다 씁니다
- **TypeScript + Zod** — 콘텐츠 스키마 검증

### 색에 대한 메모

차트와 분류 색은 색각 이상(protan·deutan·tritan) 환경에서의 구분 가능성과
표면 대비를 검증한 팔레트입니다. 색이 유일한 구분 수단이 되지 않도록,
모든 색 요소에는 이름이나 숫자 라벨이 함께 붙습니다.

## 라이선스

[Apache License 2.0](LICENSE)
