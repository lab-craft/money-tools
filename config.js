/**
 * 머니툴즈 중앙 설정 파일 (config.js)
 * ------------------------------------------------------------
 * 여기 값만 바꾸면 사이트 전체(모든 계산기 페이지)에 반영됩니다.
 *  - 애드센스 승인 후: adsense.client / slots 에 ID만 넣으면 상·하단 광고가 자동 표시
 *  - CPA 제휴 링크: cpa[카테고리].url 에 링크만 넣으면 CTA 박스 버튼이 활성화
 *  - 도메인 변경: site.url 을 실제 배포 주소로 바꾸고, HTML의 canonical/og:url도 같이 교체
 */
window.CALC_CONFIG = {
  site: {
    name: "머니툴즈",
    tagline: "생활·금융 무료 계산기",
    // 실제 배포 도메인으로 교체하세요 (끝에 / 없이)
    url: "https://lab-craft.github.io/money-tools",
    updated: "2026.12",
    contact: ""
  },

  // ── Google AdSense ──────────────────────────────────────────
  adsense: {
    client: "ca-pub-8457647219544588", // Google AdSense 게시자 ID
    slots: {
      top: "8148210337",    // 계산기 상단 반응형
      bottom: "2831983675"  // 계산기 하단 반응형
    },
    // ID를 넣기 전 미리보기용 회색 '광고 영역' 박스 표시 여부.
    // 실제 광고를 붙인 뒤에는 false로 바꾸면 여백이 사라집니다.
    showPlaceholders: false
  },

  // ── 제휴(CPA) CTA 박스 ──────────────────────────────────────
  // 2026-12-23 애드팟 회신: 기존 글·계산기 페이지에 배너·링크를 넣는 것은 금지
  // (CPA 링크는 캠페인 주제 전용 신규 글에만 허용). 따라서 애드팟 CPA 링크 5종을
  // 모두 제거하고 cpa 를 비워 두었습니다. 항목이 없으면 CTA 박스는 표시되지 않습니다.
  cpa: {},

  // 선택: Google Analytics 4 측정 ID (예: "G-XXXXXXXXXX"), 비어 있으면 미설치
  analytics: {
    ga4: ""
  }
};
