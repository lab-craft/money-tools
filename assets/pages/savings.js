/* 예금·적금 이자 계산기 페이지 스크립트 */
(function () {
  "use strict";
  var C = window.CalcCore;
  var MT = window.MT;
  var form = document.getElementById("calc-form");
  if (!C || !MT || !form) return;

  function renderZero(msgHtml) {
    MT.setText("out-maturity", "0");
    MT.setText("out-principal", "0원");
    MT.setText("out-gross-interest", "0원");
    MT.setText("out-tax", "0원");
    MT.setText("out-net-interest", "0원");
    document.getElementById("savings-breakdown").innerHTML = "";
    document.getElementById("out-compare-body").innerHTML = "";
    MT.setText("out-formula", "-");
    document.getElementById("savings-note").innerHTML = msgHtml || "";
  }

  function compute() {
    var productRadio = document.querySelector('input[name="product"]:checked');
    var product = productRadio ? productRadio.value : "deposit";
    var compoundRadio = document.querySelector('input[name="compound"]:checked');
    var compound = (compoundRadio ? compoundRadio.value : "simple") === "compound";
    var taxRadio = document.querySelector('input[name="taxType"]:checked');
    var taxType = taxRadio ? taxRadio.value : "general";

    var amountManwon = MT.parseNum(document.getElementById("amount").value);
    var amount = amountManwon * 10000;
    var rate = MT.parseNum(document.getElementById("rate").value);
    var months = Math.round(MT.parseNum(document.getElementById("months").value));

    MT.setText("amountLabel", product === "deposit" ? "예치 원금 (만원)" : "월 납입액 (만원)");
    MT.setText(
      "compoundSimpleLabel",
      product === "deposit" ? "단리" : "단리"
    );
    MT.setText(
      "compoundCompoundLabel",
      product === "deposit" ? "복리(연복리)" : "월복리"
    );

    if (amount <= 0 || months <= 0) {
      renderZero('<div class="notice notice--grey"><span class="notice-icon">i</span><span>금액과 기간(개월)을 입력하면 이자를 계산해 드려요.</span></div>');
      return;
    }
    if (months > 600) months = 600;

    var r = C.calcSavings({
      product: product,
      amount: amount,
      annualRate: rate,
      months: months,
      compound: compound,
      taxType: taxType
    });

    MT.setText("out-maturity", MT.fmt(r.maturity));
    MT.setText("out-principal", MT.won(r.principal));
    MT.setText("out-gross-interest", MT.won(r.grossInterest));
    MT.setText("out-tax", MT.won(r.tax));
    MT.setText("out-net-interest", MT.won(r.netInterest));
    MT.setText("out-product-badge", product === "deposit" ? "예금 · 거치식" : "적금 · 적립식");
    MT.setText(
      "out-rate-badge",
      "연 " + r.annualRate.toFixed(2).replace(/\.?0+$/, "") + "% · " +
      (compound ? (product === "deposit" ? "연복리" : "월복리") : "단리")
    );
    MT.setText("out-tax-badge", taxType === "exempt" ? "비과세 0%" : "일반과세 15.4%");

    var rows = [
      [product === "deposit" ? "예치 원금" : "월 납입액 × " + r.months + "개월", MT.won(r.principal), "총 납입 원금"],
      ["세전 이자", MT.won(r.grossInterest), "수익률 " + (r.returnRate * 100).toFixed(2) + "%"],
      ["이자소득세 (14%)", MT.won(r.incomeTax), "세목별 10원 미만 절사"],
      ["지방소득세 (1.4%)", MT.won(r.localTax), "이자소득세의 10%"],
      ["세금 합계", MT.won(r.tax), taxType === "exempt" ? "비과세 적용" : "15.4%"],
      ["세후 이자", MT.won(r.netInterest), "세후 수익률 " + (r.netReturnRate * 100).toFixed(2) + "%"]
    ];
    var html = "";
    rows.forEach(function (row) {
      html += '<li><span class="bd-label"><span class="dot"></span>' + row[0] + '</span><span class="bd-value">' + row[1] + "</span></li>";
    });
    html += '<li class="total"><span class="bd-label">만기 수령액 (세후)</span><span class="bd-value">' + MT.won(r.maturity) + "</span></li>";
    document.getElementById("savings-breakdown").innerHTML = html;

    var formula;
    if (product === "deposit" && !compound) {
      formula = "세전 이자 = " + MT.won(r.amount) + " × " + r.annualRate + "% × (" + r.months + "개월 ÷ 12) = " + MT.won(r.grossInterest);
    } else if (product === "deposit" && compound) {
      formula = "세전 이자 = " + MT.won(r.amount) + " × ((1 + " + (r.annualRate / 100) + ")^(" + r.months + "÷12) − 1) = " + MT.won(r.grossInterest);
    } else if (product === "installment" && !compound) {
      formula = "세전 이자 = 월 " + MT.won(r.amount) + " × " + r.annualRate + "% × (n(n+1) ÷ 24), n=" + r.months + "개월 = " + MT.won(r.grossInterest);
    } else {
      formula = "세전 이자 = 월 " + MT.won(r.amount) + " × ((1+i)^" + r.months + " − 1) ÷ i × (1+i) − 총 납입액, i = 연이율 ÷ 12 = " + MT.won(r.grossInterest);
    }
    MT.setText("out-formula", formula);

    // 일반과세 vs 비과세 비교
    var g = r.general;
    var e = r.exempt;
    var cmp = "";
    cmp += "<tr><td>일반과세 (15.4%)</td><td>" + MT.won(g.tax) + "</td><td>" + MT.won(g.netInterest) + "</td><td>" + MT.won(g.maturity) + "</td></tr>";
    cmp += "<tr><td>비과세종합저축 (0%)</td><td>" + MT.won(e.tax) + "</td><td>" + MT.won(e.netInterest) + "</td><td>" + MT.won(e.maturity) + "</td></tr>";
    document.getElementById("out-compare-body").innerHTML = cmp;

    var notes = "";
    if (taxType === "exempt") {
      notes += '<div class="notice notice--grey"><span class="notice-icon">i</span><span><strong>비과세종합저축</strong>은 1인 원금 5,000만 원 한도이며, 65세 이상 기초연금 수급자·장애인·기초생활수급자 등 대상자만 가입할 수 있어요(2026년 기준). 한도를 넘는 금액에는 15.4%가 붙어요.</span></div>';
    } else {
      notes += '<div class="notice notice--grey"><span class="notice-icon">i</span><span>이자소득세 14% + 지방소득세 1.4% = <strong>15.4%</strong>가 원천징수돼요. 세목별 10원 미만은 버리고 계산했어요.</span></div>';
    }
    if (product === "deposit" && compound) {
      notes += '<div class="notice"><span class="notice-icon">!</span><span>시중 정기예금은 대부분 <strong>단리</strong>예요. 복리 상품은 약관의 이자 계산 방식을 확인하세요.</span></div>';
    }
    if (product === "installment" && compound) {
      notes += '<div class="notice"><span class="notice-icon">!</span><span>적금 월복리는 <strong>매월 초 납입·월 단위 복리</strong>를 가정했어요. 은행 상품에 따라 이자 계산 방식이 다를 수 있어요.</span></div>';
    }
    if (r.grossInterest > 20000000) {
      notes += '<div class="notice notice--red"><span class="notice-icon">!</span><span>이자·배당 등 금융소득이 연 2,000만 원을 넘으면 <strong>금융소득 종합과세</strong> 대상이 될 수 있어요.</span></div>';
    }
    document.getElementById("savings-note").innerHTML = notes;
  }

  MT.bindForm(form, compute);
})();
