/* 2026 실업급여 모의 계산기 페이지 스크립트 */
(function () {
  "use strict";
  var C = window.CalcCore;
  var MT = window.MT;
  var form = document.getElementById("calc-form");
  if (!C || !MT || !form) return;

  var DAYS_TABLE = [
    { key: "m12", label: "1년 미만", junior: 120, senior: 120 },
    { key: "m36", label: "1년 이상 ~ 3년 미만", junior: 150, senior: 180 },
    { key: "m60", label: "3년 이상 ~ 5년 미만", junior: 180, senior: 210 },
    { key: "m120", label: "5년 이상 ~ 10년 미만", junior: 210, senior: 240 },
    { key: "m999", label: "10년 이상", junior: 240, senior: 270 }
  ];

  function bandKey(months) {
    if (months < 12) return "m12";
    if (months < 36) return "m36";
    if (months < 60) return "m60";
    if (months < 120) return "m120";
    return "m999";
  }

  function renderTable(months, senior) {
    var key = bandKey(months);
    var html = "";
    DAYS_TABLE.forEach(function (row) {
      var cls = row.key === key ? ' class="is-highlight"' : "";
      html +=
        "<tr" + cls + "><td>" + row.label + "</td>" +
        "<td>" + (senior && row.key === key && row.senior !== row.junior ? "<strong>" + row.junior + "일</strong>" : row.junior + "일") + "</td>" +
        "<td>" + (row.key === key ? "<strong>" + row.senior + "일</strong>" : row.senior + "일") + "</td></tr>";
    });
    document.getElementById("days-table-body").innerHTML = html;
  }

  function compute() {
    var gross3 = MT.parseNum(document.getElementById("last3MonthsGross").value);
    var age = MT.parseNum(document.getElementById("age").value);
    var insuredYears = MT.parseNum(document.getElementById("insuredYears").value);
    var insuredMonthsPart = MT.parseNum(document.getElementById("insuredMonths").value);
    var insuredMonths = Math.max(0, insuredYears) * 12 + Math.max(0, insuredMonthsPart);
    var disabled = document.getElementById("disabled").checked;
    var periodDays = MT.parseNum(document.getElementById("periodDays").value) || 91;
    var hours = Number(document.getElementById("hours").value) || 8;

    var senior = age >= 50 || disabled;
    renderTable(insuredMonths, senior);

    if (gross3 <= 0) {
      MT.setText("out-daily", "0");
      MT.setText("out-total", "0원");
      MT.setText("out-days", "0일");
      MT.setText("out-monthly", "0원");
      MT.setText("out-daily-avg", "0원");
      MT.setText("out-rule", "금액을 입력해 주세요");
      return;
    }

    var r = C.calcUnemployment({
      last3MonthsGross: gross3,
      periodDays: periodDays,
      age: age,
      insuredMonths: insuredMonths,
      disabled: disabled,
      hours: hours
    });

    MT.setText("out-daily", MT.fmt(r.dailyBenefit));
    MT.setText("out-daily-2", MT.fmt(r.dailyBenefit));
    MT.setText("out-days", r.payDays + "일");
    MT.setText("out-total", MT.won(r.total));
    MT.setText("out-monthly", MT.won(r.monthlyApprox));
    MT.setText("out-daily-avg", MT.won(Math.round(r.dailyAvgWage)));
    MT.setText("out-rule", r.appliedRule);
    MT.setText("out-cap", MT.won(r.cap));
    MT.setText("out-floor", MT.won(r.floor));
    MT.setText("out-base-wage", MT.won(Math.floor(r.baseDailyWage)));
    MT.setText("out-eligible-age", senior ? "50세 이상·장애인 기준" : "50세 미만 기준");

    var ruleEl = document.getElementById("out-rule-badge");
    if (ruleEl) {
      ruleEl.textContent = r.appliedRule;
      ruleEl.className = "badge " + (r.appliedRule === "하한액 적용" ? "badge--green" : r.appliedRule === "상한액 적용" ? "badge--blue" : "badge--orange");
    }

    var noteEl = document.getElementById("calc-note");
    if (noteEl) {
      if (insuredMonths < 1) {
        noteEl.innerHTML = '<div class="notice notice--grey"><span class="notice-icon">i</span><span>고용보험 가입기간이 1년 미만이면 소정급여일수는 <strong>120일</strong>이에요. 실제 수급 자격은 이직일 전 18개월 중 피보험 단위기간 180일 이상 등 조건을 함께 확인해 주세요.</span></div>';
      } else if (r.appliedRule === "하한액 적용") {
        noteEl.innerHTML = '<div class="notice"><span class="notice-icon">!</span><span>입력하신 평균임금 기준으로는 <strong>하한액(' + MT.won(r.floor) + ')</strong>이 적용돼요. 2026년 최저임금(시급 10,320원) × 1일 소정근로시간(' + r.floorHours + '시간) × 80% 기준입니다.</span></div>';
      } else if (r.appliedRule === "상한액 적용") {
        noteEl.innerHTML = '<div class="notice notice--grey"><span class="notice-icon">i</span><span>1일 기초일액이 상한(113,500원)을 넘어 <strong>상한액(' + MT.won(r.cap) + ')</strong>으로 계산됐어요. 상한액은 1일 소정근로시간과 관계없이 같아요.</span></div>';
      } else {
        noteEl.innerHTML = '<div class="notice notice--grey"><span class="notice-icon">i</span><span>실제 수령액은 고용24(work24.go.kr)에서 이직확인서·가입 이력으로 확정돼요. 이 계산기는 모의 계산용입니다.</span></div>';
      }
    }
  }

  MT.bindForm(form, compute);
})();
