/**
 * 머니툴즈 공통 UI 스크립트 (common.js)
 * - 광고 슬롯(<!-- ADSENSE_SLOT_TOP/BOTTOM -->) 렌더링
 * - 제휴(CPA) CTA 박스(<!-- CPA_CTA_SLOT -->) 렌더링
 * - 숫자 포맷/입력 보조, GA4 선택 설치
 */
(function () {
  "use strict";

  var MT = {
    fmt: function (n) {
      var v = Math.round(Number(n) || 0);
      return v.toLocaleString("ko-KR");
    },
    won: function (n) {
      return MT.fmt(n) + "원";
    },
    /** "1,234,567원" 같은 문자열에서 숫자만 뽑음 */
    parseNum: function (str) {
      if (typeof str === "number") return isFinite(str) ? str : 0;
      var cleaned = String(str == null ? "" : str).replace(/[^0-9.\-]/g, "");
      var n = Number(cleaned);
      return isFinite(n) ? n : 0;
    },
    /** 만원 단위 문자열을 원으로 */
    manwonToWon: function (str) {
      return MT.parseNum(str) * 10000;
    },
    esc: function (s) {
      return String(s == null ? "" : s)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    },
    /** 입력값이 바뀔 때마다 안전하게 다시 계산 */
    bindForm: function (form, handler) {
      if (!form) return;
      form.addEventListener("input", handler);
      form.addEventListener("change", handler);
      handler();
    },
    /** 체크박스/라디오/셀렉트 값을 읽기 */
    val: function (id) {
      var el = document.getElementById(id);
      return el ? el.value : "";
    },
    checked: function (id) {
      var el = document.getElementById(id);
      return !!(el && el.checked);
    },
    setText: function (id, text) {
      var el = document.getElementById(id);
      if (el) el.textContent = text;
    }
  };
  window.MT = MT;

  /* ───────────── 광고 슬롯 ───────────── */
  function initAdSlots() {
    var cfg = window.CALC_CONFIG || {};
    var ads = cfg.adsense || {};
    var containers = document.querySelectorAll("[data-ad-position]");
    if (!containers.length) return;

    var hasRealAd = !!(ads.client && ads.slots);
    var scriptLoaded = false;

    Array.prototype.forEach.call(containers, function (el) {
      var pos = el.getAttribute("data-ad-position");
      var slotId = (ads.slots && ads.slots[pos]) || "";

      if (ads.client && slotId) {
        el.innerHTML = "";
        var ins = document.createElement("ins");
        ins.className = "adsbygoogle";
        ins.style.display = "block";
        ins.setAttribute("data-ad-client", ads.client);
        ins.setAttribute("data-ad-slot", slotId);
        ins.setAttribute("data-ad-format", "auto");
        ins.setAttribute("data-full-width-responsive", "true");
        el.appendChild(ins);
        try {
          (window.adsbygoogle = window.adsbygoogle || []).push({});
        } catch (e) {}
        if (!scriptLoaded) {
          scriptLoaded = true;
          // <head>에 애드센스 스크립트가 이미 있으면 중복으로 넣지 않는다
          var hasScript = false;
          try {
            hasScript = !!document.querySelector('script[src*="adsbygoogle.js"]');
          } catch (e) {}
          if (!hasScript) {
            var s = document.createElement("script");
            s.async = true;
            s.crossOrigin = "anonymous";
            s.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + encodeURIComponent(ads.client);
            document.head.appendChild(s);
          }
        }
      } else if (ads.showPlaceholders) {
        el.innerHTML =
          '<div class="ad-placeholder" role="note" aria-label="광고 영역">광고 영역' +
          '<small>· AdSense ' + (pos === "top" ? "상단" : "하단") + " 슬롯</small></div>";
      } else {
        el.style.display = "none";
      }
    });

    if (hasRealAd && !scriptLoaded) {
      // client는 있으나 슬롯이 일부 비어 있는 경우
    }
  }

  /* ───────────── CPA CTA 박스 ───────────── */
  function initCpaBoxes() {
    var cfg = window.CALC_CONFIG || {};
    var boxes = document.querySelectorAll("[data-cpa-slot]");
    if (!boxes.length) return;

    Array.prototype.forEach.call(boxes, function (el) {
      var key = el.getAttribute("data-cpa-slot");
      var item = cfg.cpa && cfg.cpa[key];
      if (!item) {
        el.style.display = "none";
        return;
      }
      var hasUrl = !!(item.url && String(item.url).trim() && item.url !== "#");
      var disclosure = item.disclosure || "이 영역은 제휴 마케팅 링크로, 이용 시 일정 수수료를 받을 수 있습니다.";
      var buttonHtml = hasUrl
        ? '<a class="cpa-btn" href="' + MT.esc(item.url) + '" target="_blank" rel="sponsored noopener noreferrer">' +
            MT.esc(item.button || "자세히 보기") + " →</a>"
        : '<span class="cpa-btn is-disabled" aria-disabled="true">' +
            MT.esc(item.button || "제휴 혜택 보기") + " <small>· 링크 연결 예정</small></span>";

      el.innerHTML =
        '<aside class="cpa-box" aria-label="제휴 혜택 안내">' +
          '<p class="cpa-eyebrow">' + MT.esc(item.eyebrow || "제휴 혜택") + "</p>" +
          '<h2 class="cpa-title">' + MT.esc(item.title || "") + "</h2>" +
          '<p class="cpa-desc">' + MT.esc(item.description || "") + "</p>" +
          buttonHtml +
          '<p class="cpa-disclosure">' + MT.esc(disclosure) + "</p>" +
        "</aside>";
    });
  }

  /* ───────────── 숫자 콤마 입력 보조 ───────────── */
  function initCommaInputs() {
    var inputs = document.querySelectorAll('input[data-comma="true"]');
    Array.prototype.forEach.call(inputs, function (input) {
      input.addEventListener("input", function () {
        var digits = input.value.replace(/[^0-9]/g, "");
        if (digits.length > 15) digits = digits.slice(0, 15);
        if (!digits) {
          input.value = "";
          return;
        }
        var formatted = Number(digits).toLocaleString("ko-KR");
        if (formatted !== input.value) {
          input.value = formatted;
          try {
            input.setSelectionRange(formatted.length, formatted.length);
          } catch (e) {}
        }
      });
    });
  }

  /* ───────────── GA4 (선택) ───────────── */
  function initAnalytics() {
    var cfg = window.CALC_CONFIG || {};
    var id = cfg.analytics && cfg.analytics.ga4;
    if (!id) return;
    var s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(id);
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", id);
  }

  function init() {
    initAdSlots();
    initCpaBoxes();
    initCommaInputs();
    initAnalytics();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
