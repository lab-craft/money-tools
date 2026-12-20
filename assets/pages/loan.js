/* 대출 이자 계산기 페이지 스크립트 */
(function () {
  "use strict";
  var C = window.CalcCore;
  var MT = window.MT;
  var form = document.getElementById("calc-form");
  if (!C || !MT || !form) return;

  var METHODS = [
    { key: "equalPayment", name: "원리금균등" },
    { key: "equalPrincipal", name: "원금균등" },
    { key: "bullet", name: "만기일시" }
  ];

  function renderSchedule(tbodyId, result) {
    var tbody = document.getElementById(tbodyId);
    if (!tbody) return;
    var html = "";
    for (var i = 0; i < result.rows.length; i++) {
      var row = result.rows[i];
      html +=
        "<tr><td>" + row.no + "회차</td><td>" + MT.fmt(row.payment) + "</td><td>" + MT.fmt(row.principal) +
        "</td><td>" + MT.fmt(row.interest) + "</td><td>" + MT.fmt(row.balance) + "</td></tr>";
    }
    if (!result.rows.length) {
      html = '<tr><td colspan="5" style="text-align:center;color:#8b95a1">금액을 입력하면 상환 스케줄이 표시돼요</td></tr>';
    }
    tbody.innerHTML = html;
  }

  function compute() {
    var principal = MT.parseNum(document.getElementById("principal").value) * 10000; // 만원 → 원
    var annualRate = MT.parseNum(document.getElementById("rate").value);
    var years = MT.parseNum(document.getElementById("termYears").value);
    var months = Math.round(years * 12);

    if (principal <= 0 || months <= 0) {
      MT.setText("eqPay-monthly", "0원");
      MT.setText("eqPay-interest", "0원");
      MT.setText("eqPay-total", "0원");
      MT.setText("loan-tip", "대출 원금과 기간을 입력해 주세요.");
      MT.setText("out-term-months", "0개월");
      document.getElementById("compare-body").innerHTML = "";
      METHODS.forEach(function (m) { renderSchedule("tbody-" + m.key, { rows: [] }); });
      return;
    }

    var r = C.calcLoan({ principal: principal, annualRate: annualRate, months: months });
    var eqPay = r.equalPayment, eqPrin = r.equalPrincipal, bullet = r.bullet;

    MT.setText("eqPay-monthly", MT.won(eqPay.monthlyPayment));
    MT.setText("eqPay-interest", MT.won(eqPay.totalInterest));
    MT.setText("eqPay-total", MT.won(eqPay.totalPayment));
    MT.setText("out-term-months", months + "개월 (" + years + "년)");

    // 비교 카드
    var rowsData = [
      {
        name: "원리금균등", tag: "매월 동일", primary: true,
        monthly: MT.won(eqPay.monthlyPayment),
        monthlyNote: "매달 같은 금액",
        interest: eqPay.totalInterest, total: eqPay.totalPayment
      },
      {
        name: "원금균등", tag: "점점 감소", primary: false,
        monthly: MT.won(eqPrin.firstPayment) + " → " + MT.won(eqPrin.lastPayment),
        monthlyNote: "첫 달 → 마지막 달",
        interest: eqPrin.totalInterest, total: eqPrin.totalPayment
      },
      {
        name: "만기일시", tag: "이자만 납부", primary: false,
        monthly: MT.won(bullet.firstPayment),
        monthlyNote: "월 이자 (원금은 만기 일시 상환)",
        interest: bullet.totalInterest, total: bullet.totalPayment
      }
    ];
    var html = "";
    rowsData.forEach(function (row) {
      var ratio = principal > 0 ? (row.interest / principal) * 100 : 0;
      html +=
        '<div class="compare-card' + (row.primary ? " is-primary" : "") + '">' +
          '<div class="compare-head"><strong>' + row.name + '</strong><span class="badge">' + row.tag + "</span></div>" +
          '<p class="compare-monthly"><strong>' + row.monthly + "</strong><br>" + row.monthlyNote + "</p>" +
          "<ul>" +
            "<li><span>총 이자</span><b>" + MT.fmt(row.interest) + "원</b></li>" +
            "<li><span>총 상환액</span><b>" + MT.fmt(row.total) + "원</b></li>" +
            "<li><span>원금 대비 이자</span><b>" + ratio.toFixed(1) + "%</b></li>" +
          "</ul>" +
        "</div>";
    });
    document.getElementById("compare-body").innerHTML = html;

    // 팁
    var diff = eqPay.totalInterest - eqPrin.totalInterest;
    var tip = "";
    if (diff > 0) {
      tip =
        "원금균등이 원리금균등보다 총 이자를 <strong>" + MT.won(diff) + "</strong> 덜 내요. 대신 첫 달 상환액은 <strong>" +
        MT.won(eqPrin.firstPayment - eqPay.monthlyPayment) + "</strong> 더 많아요.";
    } else {
      tip = "이자율이 0%라면 상환 방식에 관계없이 총 이자는 0원이에요.";
    }
    document.getElementById("loan-tip").innerHTML = tip;

    METHODS.forEach(function (m) {
      renderSchedule("tbody-" + m.key, r[m.key]);
    });
  }

  /* 탭 */
  var tabs = document.querySelectorAll("[data-loan-tab]");
  Array.prototype.forEach.call(tabs, function (btn) {
    btn.addEventListener("click", function () {
      var key = btn.getAttribute("data-loan-tab");
      Array.prototype.forEach.call(tabs, function (b) {
        var active = b === btn;
        b.setAttribute("aria-selected", active ? "true" : "false");
        b.tabIndex = active ? 0 : -1;
      });
      METHODS.forEach(function (m) {
        var panel = document.getElementById("panel-" + m.key);
        if (panel) panel.hidden = m.key !== key;
      });
    });
  });

  MT.bindForm(form, compute);
})();
