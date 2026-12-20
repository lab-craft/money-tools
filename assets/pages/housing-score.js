/* 아파트 청약 가점 계산기 페이지 스크립트 */
(function () {
  "use strict";
  var C = window.CalcCore;
  var MT = window.MT;
  var form = document.getElementById("calc-form");
  if (!C || !MT || !form) return;

  var ownYearsEl = document.getElementById("ownYears");
  var under30El = document.getElementById("under30");

  function syncOwnYears() {
    if (!ownYearsEl || !under30El) return;
    ownYearsEl.disabled = under30El.checked;
    var wrap = ownYearsEl.closest(".input-wrap");
    if (wrap) wrap.style.opacity = under30El.checked ? "0.45" : "1";
  }

  function compute() {
    syncOwnYears();
    var r = C.calcHousingScore({
      under30Unmarried: under30El ? under30El.checked : false,
      ownYears: MT.parseNum(ownYearsEl.value),
      dependents: MT.parseNum(document.getElementById("dependents").value),
      depositorYears: MT.parseNum(document.getElementById("depositorYears").value),
      depositorMonths: MT.parseNum(document.getElementById("depositorMonths").value)
    });

    MT.setText("out-total", String(r.total));
    MT.setText("out-total-2", String(r.total));
    MT.setText("out-grade", r.grade);
    MT.setText("out-percent-text", "84점 만점 중 " + r.percent + "% · 남은 점수 " + r.remaining + "점");
    MT.setText("own-score", r.ownScore + "점");
    MT.setText("dep-score", r.depScore + "점");
    MT.setText("fund-score", r.fundScore + "점");
    MT.setText("own-label", r.ownLabel);
    MT.setText("dep-label", r.depLabel);
    MT.setText("fund-label", r.fundLabel);

    document.getElementById("score-bar").innerHTML =
      '<span style="width:' + ((r.ownScore / 84) * 100).toFixed(2) + '%;background:#3182f6" title="무주택기간"></span>' +
      '<span style="width:' + ((r.depScore / 84) * 100).toFixed(2) + '%;background:#00b386" title="부양가족"></span>' +
      '<span style="width:' + ((r.fundScore / 84) * 100).toFixed(2) + '%;background:#ff8a00" title="청약통장"></span>';

    var gradeBadge = document.getElementById("out-grade-badge");
    if (gradeBadge) {
      gradeBadge.className = "badge " + (
        r.grade === "최상위권" ? "badge--blue" :
        r.grade === "높은 편" ? "badge--green" :
        r.grade === "보통" ? "badge--orange" : "badge--red"
      );
    }
  }

  MT.bindForm(form, compute);
})();
