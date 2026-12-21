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
  // 카테고리 키: salary, unemployment, tax-card, loan, housing-score, severance
  // url 이 비어 있으면 '제휴 링크 연결 예정' 상태로 표시됩니다.
  cpa: {
    salary: {
      eyebrow: "제휴 · 맞춤 보험 비교",
      title: "내 연봉·나이에 맞는 보험료, 무료로 비교해 보세요",
      description: "같은 보장도 보험사마다 보험료 차이가 커요. 1분이면 내 조건에 맞는 무료 견적을 받아볼 수 있어요.",
      button: "보험료 무료 비교하기",
      url: "",
      disclosure: "이 영역은 제휴 마케팅 링크로, 이용 시 일정 수수료를 받을 수 있습니다."
    },
    unemployment: {
      eyebrow: "제휴 · 재취업 지원",
      title: "실업급여 받는 동안, 국비지원으로 빨리 재취업하기",
      description: "내 경력에 맞는 국비지원 직무교육·취업 지원 과정을 무료로 찾아보세요.",
      button: "내게 맞는 과정 찾기",
      url: "",
      disclosure: "이 영역은 제휴 마케팅 링크로, 이용 시 일정 수수료를 받을 수 있습니다."
    },
    "tax-card": {
      eyebrow: "제휴 · 카드·렌탈 비교",
      title: "연말정산 공제 더 받는 카드, 한눈에 비교하기",
      description: "전월 실적·혜택이 다른 카드와 렌탈 상품을 무료로 비교해 보세요.",
      button: "혜택 비교하기",
      url: "",
      disclosure: "이 영역은 제휴 마케팅 링크로, 이용 시 일정 수수료를 받을 수 있습니다."
    },
    loan: {
      eyebrow: "제휴 · 대출 비교",
      title: "내 조건에 맞는 최저금리 대출, 무료로 비교해 보세요",
      description: "은행마다 금리와 한도가 달라요. 한 번에 비교하고 유리한 조건을 찾아보세요.",
      button: "대출 금리 비교하기",
      url: "",
      disclosure: "이 영역은 제휴 마케팅 링크로, 이용 시 일정 수수료를 받을 수 있습니다."
    },
    "housing-score": {
      eyebrow: "제휴 · 분양·청약 상담",
      title: "내 가점으로 당첨 가능한 분양 단지 확인해 보기",
      description: "전국 분양 단지의 청약 일정과 예상 커트라인을 무료로 받아볼 수 있어요.",
      button: "분양 정보 받아보기",
      url: "",
      disclosure: "이 영역은 제휴 마케팅 링크로, 이용 시 일정 수수료를 받을 수 있습니다."
    },
    severance: {
      eyebrow: "제휴 · 퇴직연금·IRP",
      title: "퇴직금, 놀리지 말고 연금저축·IRP로 굴려 보세요",
      description: "퇴직금을 받은 뒤 세액공제와 운용 수익을 함께 챙길 수 있는 방법을 확인해 보세요.",
      button: "IRP 혜택 확인하기",
      url: "",
      disclosure: "이 영역은 제휴 마케팅 링크로, 이용 시 일정 수수료를 받을 수 있습니다."
    }
  },

  // 선택: Google Analytics 4 측정 ID (예: "G-XXXXXXXXXX"), 비어 있으면 미설치
  analytics: {
    ga4: ""
  }
};
