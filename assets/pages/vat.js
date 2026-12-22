/* 부가세(VAT) 계산기 페이지 스크립트 */
(function () {
  "use strict";
  var C = window.CalcCore;
  var MT = window.MT;
  var form = document.getElementById("calc-form");
  if (!C || !MT || !form) return;

  var ROUND_LABEL = { floor: "원 미만 절사", round: "원 미만 반올림", ceil: "원 미만 올림" };

  function compute() {
    var modeRadio = document.querySelector('input[name="vatMode"]:checked');
    var mode = modeRadio ? modeRadio.value : "supply";
    var amount = MT.parseNum(document.getElementById("amount").value);
    var rounding = document.getElementById("rounding").value || "floor";

    MT.setText("amountLabel", mode === "supply" ? "공급가액 (부가세 별도)" : "합계금액 (부가세 포함)");

    var r = C.calcVat({ mode: mode, amount: amount, rounding: rounding });

    MT.setText("out-vat", MT.fmt(r.vat));
    MT.setText("out-supply", MT.won(r.supply));
    MT.setText("out-total", MT.won(r.total));
    MT.setText("out-mode-badge", mode === "supply" ? "공급가액 → 부가세" : "합계 → 역산");
    MT.setText("out-round-badge", ROUND_LABEL[r.rounding]);

    var rows = [];
    if (mode === "supply") {
      rows.push(["공급가액 (부가세 별도)", MT.won(r.supply), "입력한 금액"]);
      rows.push(["부가세 = 공급가액 × 10%", MT.won(r.vat), ROUND_LABEL[r.rounding]]);
      rows.push(["합계 (공급대가) = 공급가액 + 부가세", MT.won(r.total), "실제 결제·청구 금액"]);
    } else {
      rows.push(["합계금액 (부가세 포함)", MT.won(r.total), "입력한 금액"]);
      rows.push(["공급가액 = 합계 ÷ 1.1", MT.won(r.supply), ROUND_LABEL[r.rounding]]);
      rows.push(["부가세 = 합계 − 공급가액", MT.won(r.vat), "합계와 공급가액의 차이"]);
    }
    var html = "";
    rows.forEach(function (row, idx) {
      var cls = idx === 2 ? ' class="total"' : "";
      html += "<li" + cls + '><span class="bd-label"><span class="dot"></span>' + row[0] + '</span><span class="bd-value">' + row[1] + "</span></li>";
    });
    document.getElementById("vat-breakdown").innerHTML = html;

    if (mode === "supply") {
      MT.setText("out-formula", MT.won(r.supply) + " × 10% = 부가세 " + MT.won(r.vat) + " · 합계 " + MT.won(r.total));
    } else {
      MT.setText("out-formula", MT.won(r.total) + " ÷ 1.1 = 공급가액 " + MT.won(r.supply) + " · 부가세 " + MT.won(r.vat));
    }

    // 공급가액별 빠른 표 (현재 원 단위 처리 기준)
    var sample = [1000000, 3000000, 5000000, 10000000, 30000000];
    var tableHtml = "";
    sample.forEach(function (a) {
      var x = C.calcVat({ mode: "supply", amount: a, rounding: rounding });
      var hl = Math.abs(a - r.supply) < 1 && mode === "supply" ? ' class="is-highlight"' : "";
      tableHtml +=
        "<tr" + hl + "><td>" + MT.won(x.supply) + "</td><td>" + MT.won(x.vat) + "</td><td>" + MT.won(x.total) + "</td></tr>";
    });
    document.getElementById("out-vat-table").innerHTML = tableHtml;

    var notes = "";
    if (amount <= 0) {
      notes += '<div class="notice notice--grey"><span class="notice-icon">i</span><span>금액을 입력하면 공급가액·부가세·합계를 계산해 드려요.</span></div>';
    } else if (mode === "total") {
      notes += '<div class="notice"><span class="notice-icon">!</span><span>부가세 포함 금액에 10%를 곱하면 세금이 달라져요. 합계에서 역산할 때는 <strong>÷ 1.1</strong>(부가세 = 합계 ÷ 11)로 계산해야 해요.</span></div>';
    } else {
      notes += '<div class="notice notice--grey"><span class="notice-icon">i</span><span>일반과세자의 부가가치세율은 업종과 관계없이 <strong>10%</strong>예요. 세금계산서·회계프로그램의 원 단위 처리 방식에 따라 1원 차이가 날 수 있어요.</span></div>';
    }
    if (r.rounding === "floor" && amount > 0 && mode === "total") {
      notes += '<div class="notice notice--grey"><span class="notice-icon">i</span><span>공급가액을 먼저 원 단위로 절사하고, 부가세는 합계에서 공급가액을 뺀 금액으로 맞췄어요(합계·세액이 정확히 일치).</span></div>';
    }
    document.getElementById("vat-note").innerHTML = notes;
  }

  MT.bindForm(form, compute);
})();
