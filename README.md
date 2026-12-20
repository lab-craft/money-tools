# 머니툴즈 — 생활·금융 무료 계산기 6종

> **배포 주소**: https://lab-craft.github.io/money-tools/ (GitHub Pages · `lab-craft/money-tools` `main` 브랜치)

2026년 기준 한국 생활·금융 계산기를 모은 정적(static) 웹사이트입니다. 빌드 도구 없이 HTML/CSS/JS 파일만으로 돌아가서 GitHub Pages, Cloudflare Pages, Netlify, 일반 웹호스팅 어디에나 폴더째 올리면 바로 동작합니다.

## 구성

| 파일 | 설명 |
|---|---|
| `index.html` | 허브(랜딩) 페이지 — 계산기 6종 카드, FAQ |
| `salary.html` | 2026~2027 연봉 실수령액 계산기 (4대보험 9.72%·소득세·비과세 식대·부양가족) |
| `unemployment.html` | 2026 실업급여 모의 계산기 (상한 68,100원·하한 66,048원·120~270일) |
| `tax-card.html` | 연말정산 신용·체크카드 소득공제 시뮬레이터 (2025·2026 사용분) |
| `loan.html` | 대출 이자 계산기 (원리금균등·원금균등·만기일시 + 월별 스케줄) |
| `housing-score.html` | 아파트 청약 가점 계산기 (32+35+17=84점) |
| `severance.html` | 퇴직금 모의 계산기 (3개월 평균임금·재직일수·통상임금 비교) |
| `config.js` | **중앙 설정** — 애드센스 ID, CPA 제휴 링크, 사이트 주소 |
| `assets/calc-core.js` | 계산 엔진 (순수 함수 모음) |
| `assets/common.js` | 공통 UI — 광고 슬롯·제휴 CTA 박스 렌더링, 숫자 콤마 입력 |
| `assets/style.css` | 공통 스타일 (모바일 우선, 외부 폰트/라이브러리 없음) |
| `assets/pages/*.js` | 계산기별 페이지 스크립트 |
| `sitemap.xml`, `robots.txt` | 검색엔진 색인용 |
| `assets/og-image.png` | OpenGraph 미리보기 이미지 (1200×630) |

## 배포 전 3가지

### 1) 도메인 바꾸기
`sitemap.xml`, `robots.txt`, 각 HTML의 `canonical` / `og:url` / `og:image` 에 들어 있는
`https://calc-hub.example.com` 을 실제 도메인으로 한 번에 바꾸세요.

```bash
grep -rl "calc-hub.example.com" . | xargs sed -i 's#https://calc-hub.example.com#https://내도메인#g'
```
`config.js`의 `site.url`도 같이 바꿔 주세요.

### 2) 애드센스 붙이기 (`config.js`)
```js
adsense: {
  client: "ca-pub-1234567890123456",
  slots: { top: "1111111111", bottom: "2222222222" },
  showPlaceholders: false   // 실제 광고가 뜨면 false
}
```
- 슬롯은 모든 페이지 상단(`<!-- ADSENSE_SLOT_TOP -->`), 하단(`<!-- ADSENSE_SLOT_BOTTOM -->`)에 들어 있습니다.
- `client` 와 슬롯 ID를 비워 두면 미리보기용 회색 "광고 영역" 박스가 보입니다.

### 3) CPA 제휴 링크 넣기 (`config.js`)
`cpa` 아래 카테고리별로 `url` 만 채우면 버튼이 활성화됩니다.

| 키 | 들어가는 페이지 | 기본 문구 |
|---|---|---|
| `salary` | salary.html | 맞춤 보험 비교 |
| `unemployment` | unemployment.html | 국비지원 재취업 |
| `tax-card` | tax-card.html | 카드·렌탈 비교 |
| `loan` | loan.html | 대출 금리 비교 |
| `housing-score` | housing-score.html | 분양·청약 상담 |
| `severance` | severance.html | 퇴직연금·IRP |

`url` 이 비어 있으면 "링크 연결 예정" 회색 버튼으로 표시됩니다.
제목·설명·버튼 문구도 같은 파일에서 바로 바꿀 수 있습니다.

## 계산 기준 (2026년 12월 확인)

- **연봉 실수령액**: 2026년 국민연금 4.75%, 건강보험 3.595%, 장기요양(건강보험료×13.14%), 고용보험 0.9% → 합계 약 9.72%. 소득세는 근로소득공제·인적공제(150만 원/명)·보험료 공제·근로소득세액공제·표준세액공제(13만 원)·지방소득세 10%를 반영한 연말정산 기준 추정치. 2027년 예상(국민연금 5.0%, 장기요양 13.90%) 선택 가능.
- **실업급여**: 2026년 이직자 기준 1일 상한 68,100원(기초일액 113,500원×60%), 하한 66,048원(최저임금 10,320원×8시간×80%), 소정급여일수 120~270일.
- **카드 소득공제**: 총급여 25% 초과분, 신용 15%·체크/현금 30%·전통시장/대중교통 40%·문화체육 30%(7천 이하). 2026년 사용분부터 자녀 1명당 기본한도 +50만 원(7천 초과 +25만 원).
- **대출 이자**: 원리금균등·원금균등·만기일시 수식 계산, 원 단위 반올림.
- **청약 가점**: 주택공급에 관한 규칙 별표 1 배점(무주택 32 + 부양가족 35 + 통장 17 = 84점).
- **퇴직금**: 평균임금 = 3개월 임금총액 ÷ 3개월 일수, 퇴직금 = 평균임금 × 30일 × (재직일수 ÷ 365), 통상임금(월 209시간 환산)과 비교해 높은 쪽 적용.

> 세법·요율은 바뀔 수 있습니다. `assets/calc-core.js` 상단의 상수(`SALARY_RULES`, `UNEMPLOYMENT_RULES`, `TAX_BRACKETS`)만 고치면 전체 페이지에 반영됩니다.

## 로컬에서 확인하기

```bash
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000 열기
```

### 자동 검증 (선택)

```bash
pip install quickjs lxml            # 계산 엔진 + HTML 정적 점검
python3 calc-hub/tests/verify.py    # 계산 215개 케이스·페이지 스크립트·SEO 점검

pip install playwright && python3 -m playwright install chromium-headless-shell
# 위 서버(8765)를 켠 상태에서:
BASE_URL=http://127.0.0.1:8765 python3 calc-hub/tests/browser_check.py
# → 콘솔 에러, 360px 가로 넘침, 입력 조작 후 갱신, 스크린샷 저장
```

모든 계산은 브라우저에서만 실행되며 입력값을 서버로 보내지 않습니다.
