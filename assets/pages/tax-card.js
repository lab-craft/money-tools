/* 연말정산 신용·체크카드 소득공제 시뮬레이터 페이지 스크립트 */
(function () {
  "use strict";
  var C = window.CalcCore;
  var MT = window.MT;
  var form = document.getElementById("calc-form");
  if (!C || !MT || !form) return;

  function compute() {
    var grossManwon = MT.parseNum(document.getElementById("gross").value);
    var gross = grossManwon * 10000;
    var credit = MT.parseNum(document.getElementById("credit").value);
    var debit = MT.parseNum(document.getElementById("debit").value);
    var traditional = MT.parseNum(document.getElementById("traditional").value);
    var transit = MT.parseNum(document.getElementById("transit").value);
    var culture = MT.parseNum(document.getElementById("culture").value);
    var children = Number(document.getElementById("children").value) || 0;
    var ruleRadio = document.querySelector('input[name="ruleYear"]:checked');
    var ruleYear = ruleRadio ? ruleRadio.value : "2026";

    if (gross <= 0) {
      MT.setText("out-total", "0");
      MT.setText("out-saving", "0원");
      MT.setText("out-rate", "0");
      document.getElementById("card-breakdown").innerHTML = "";
      document.getElementById("tax-note").innerHTML = "";
      return;
    }

    var r = C.calcCardDeduction({
      gross: gross,
      credit: credit,
      debit: debit,
      traditional: traditional,
      transit: transit,
      culture: culture,
      children: children,
      ruleYear: ruleYear
    });

    MT.setText("out-total", MT.fmt(r.total));
    MT.setText("out-saving", MT.won(r.estimatedSaving));
    MT.setText("out-rate", (r.marginalRate * 100).toFixed(0) + "%");
    MT.setText("out-rule-badge", ruleYear === "2026" ? "2026년 사용분(2027년 초 정산)" : "2025년 사용분(2026년 초 정산)");
    MT.setText("out-threshold", MT.won(r.threshold));
    MT.setText("out-eligible", MT.won(r.eligible));

    var rows = [
      ["총급여", MT.won(r.gross), ""],
      ["최저사용금액 (총급여 × 25%)", MT.won(r.threshold), "이 금액을 넘게 써야 공제 시작"],
      ["공제대상 지출 합계", MT.won(r.eligible), r.over70 ? "총급여 7천 초과 → 문화체육 사용분 제외" : "신용·체크·현금·전통시장·대중교통·문화체육"],
      ["① 산출 공제액 (한도 전)", MT.won(Math.floor(r.calculated)), "신용 15% · 체크·현금 30% · 전통시장·대중교통 40%"],
      ["② 기본한도", MT.won(r.baseLimit), r.childBonus > 0 ? "자녀 가산 " + MT.won(r.childBonus) + " 포함" : (r.over70 ? "총급여 7천 초과 250만 원" : "총급여 7천 이하 300만 원")],
      ["기본공제액 = min(①, ②)", MT.won(Math.floor(r.baseDeduction)), ""],
      ["한도 초과분", MT.won(Math.floor(r.excess)), "추가공제 계산에 사용"],
      ["추가공제 대상액", MT.won(Math.floor(r.extraPool)), "전통시장·대중교통 40%(+문화체육)"],
      ["추가한도", MT.won(r.extraLimit), "연간 추가공제 한도"],
      ["추가공제액", MT.won(Math.floor(r.extraDeduction)), "min(한도초과분, 추가공제 대상액, 추가한도)"]
    ];
    var html = "";
    rows.forEach(function (row) {
      html += '<li><span class="bd-label"><span class="dot"></span>' + row[0] + '</span><span class="bd-value">' + row[1] + "</span></li>";
    });
    html +=
      '<li class="total"><span class="bd-label">총 소득공제 (기본 + 추가)</span><span class="bd-value">' + MT.won(r.total) + "</span></li>";
    document.getElementById("card-breakdown").innerHTML = html;

    // 안내 문구
    var note = "";
    if (r.eligible <= r.threshold) {
      var shortfall = r.threshold - r.eligible;
      note =
        '<div class="notice"><span class="notice-icon">!</span><span><strong>아직 공제가 시작되지 않아요.</strong> 총급여의 25%(' +
        MT.won(r.threshold) + ")까지 " + MT.won(shortfall) +
        " 더 써야 공제가 적용돼요. 지금 사용액은 " + MT.won(r.eligible) + "이에요.</span></div>";
    } else if (r.total <= 0) {
      note = '<div class="notice notice--grey"><span class="notice-icon">i</span><span>계산된 공제액이 없어요. 사용액을 확인해 주세요.</span></div>';
    } else if (r.extraDeduction < r.excess && r.extraPool > 0) {
      note = '<div class="notice notice--grey"><span class="notice-icon">i</span><span>한도 초과분 중 추가공제 대상(전통시장·대중교통)이 한도에 닿아 <strong>' +
        MT.won(Math.floor(r.excess - r.extraDeduction)) + "</strong>은 공제되지 않았어요.</span></div>";
    } else {
      note = '<div class="notice notice--grey"><span class="notice-icon">i</span><span>예상 절감 세액은 총급여 기준 <strong>한계세율 ' +
        (r.marginalRate * 100).toFixed(0) + "% + 지방소득세 10%</strong>로 추정한 값이에요. 다른 소득공제·세액공제에 따라 실제 환급액은 달라져요.</span></div>";
    }
    document.getElementById("tax-note").innerHTML = note;
  }

  MT.bindForm(form, compute);
})();
