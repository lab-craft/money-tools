/* 연봉 실수령액 계산기 페이지 스크립트 */
(function () {
  "use strict";
  var C = window.CalcCore;
  var MT = window.MT;
  var form = document.getElementById("calc-form");
  if (!C || !MT || !form) return;

  var TABLE_SALARIES = [3000, 3500, 4000, 4500, 5000, 6000, 7000, 8000, 10000, 15000, 20000];

  function currentOptions() {
    var yearRadio = document.querySelector('input[name="salaryYear"]:checked');
    return {
      family: Number(document.getElementById("family").value) || 1,
      meal: document.getElementById("meal").checked,
      year: yearRadio ? yearRadio.value : "2026"
    };
  }

  function render(r, opts) {
    MT.setText("out-net-monthly", MT.fmt(r.netMonthly));
    MT.setText("out-net-annual", MT.won(r.netAnnual));
    MT.setText("out-gross-monthly", MT.won(Math.round(r.monthlyGross)));
    MT.setText("out-deduction-total", MT.won(r.totalDeductionAnnual));
    MT.setText("out-deduction-rate", (r.effectiveDeductionRate * 100).toFixed(1) + "%");
    MT.setText("out-taxable-annual", MT.won(r.annualTaxable));
    MT.setText("out-year-badge", r.ruleLabel);
    MT.setText(
      "out-meal-note",
      opts.meal
        ? "비과세 식대 월 20만 원(연 " + MT.fmt(r.mealAnnual) + "원) 반영 · 과세 연봉 " + MT.won(r.annualTaxable)
        : "비과세 식대 미적용 · 연봉 전체가 과세 대상이에요"
    );

    var rows = [
      ["국민연금", r.monthly.pension, r.annual.pension],
      ["건강보험", r.monthly.health, r.annual.health],
      ["장기요양보험", r.monthly.ltc, r.annual.ltc],
      ["고용보험", r.monthly.employment, r.annual.employment],
      ["소득세", r.monthly.incomeTax, r.annual.incomeTax],
      ["지방소득세", r.monthly.localTax, r.annual.localTax]
    ];
    var html = "";
    rows.forEach(function (row) {
      html += "<tr><td>" + row[0] + "</td><td>" + MT.fmt(row[1]) + "</td><td>" + MT.fmt(row[2]) + "</td></tr>";
    });
    html +=
      '<tr class="is-highlight"><td>공제 합계</td><td>' + MT.fmt(r.monthly.total) + "</td><td>" + MT.fmt(r.totalDeductionAnnual) + "</td></tr>";
    html +=
      "<tr><td>실수령액</td><td>" + MT.fmt(r.netMonthly) + "</td><td>" + MT.fmt(r.netAnnual) + "</td></tr>";
    document.getElementById("salary-breakdown").innerHTML = html;

    // 구성 막대
    var total = r.annualGross || 1;
    var insPct = (r.insuranceAnnual / total) * 100;
    var taxPct = (r.taxAnnual / total) * 100;
    var netPct = Math.max(0, 100 - insPct - taxPct);
    document.getElementById("bar-stack").innerHTML =
      '<span style="width:' + insPct.toFixed(2) + '%;background:#3182f6" title="4대보험"></span>' +
      '<span style="width:' + taxPct.toFixed(2) + '%;background:#ff8a00" title="세금"></span>' +
      '<span style="width:' + netPct.toFixed(2) + '%;background:#c9e2ff" title="실수령"></span>';
    MT.setText(
      "bar-legend",
      "4대보험 " + (insPct).toFixed(1) + "% · 세금 " + (taxPct).toFixed(1) + "% · 실수령 " + netPct.toFixed(1) + "%"
    );
  }

  function renderTable(opts, currentManwon) {
    var html = "";
    TABLE_SALARIES.forEach(function (manwon) {
      var r = C.calcSalary({
        annualGross: manwon * 10000,
        family: opts.family,
        meal: opts.meal,
        year: opts.year
      });
      var highlight = Math.abs(manwon - currentManwon) < 1 ? ' class="is-highlight"' : "";
      html +=
        "<tr" + highlight + "><td>" + MT.fmt(manwon) + "만 원</td><td>" + MT.fmt(r.netMonthly) +
        "원</td><td>" + MT.fmt(r.netAnnual) + "원</td></tr>";
    });
    document.getElementById("salary-table-body").innerHTML = html;
  }

  function compute() {
    var opts = currentOptions();
    var manwon = MT.parseNum(document.getElementById("annualGross").value);
    var annualGross = manwon * 10000;
    if (annualGross <= 0) {
      MT.setText("out-net-monthly", "0");
      MT.setText("out-net-annual", "0원");
      MT.setText("out-gross-monthly", "0원");
      MT.setText("out-deduction-total", "0원");
      MT.setText("out-deduction-rate", "0%");
      MT.setText("out-taxable-annual", "0원");
      document.getElementById("salary-breakdown").innerHTML = "";
      document.getElementById("bar-stack").innerHTML = "";
      MT.setText("bar-legend", "");
      renderTable(opts, -1);
      return;
    }
    var r = C.calcSalary({
      annualGross: annualGross,
      family: opts.family,
      meal: opts.meal,
      year: opts.year
    });
    render(r, opts);
    renderTable(opts, manwon);
  }

  MT.bindForm(form, compute);
})();
