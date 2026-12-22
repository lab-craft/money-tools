/* 2026 연말정산 예상 환급액 계산기 페이지 스크립트 */
(function () {
  "use strict";
  var C = window.CalcCore;
  var MT = window.MT;
  var form = document.getElementById("calc-form");
  if (!C || !MT || !form) return;

  function renderZero(msgHtml) {
    MT.setText("out-refund", "0");
    MT.setText("out-result-label", "예상 환급액");
    MT.setText("out-determined", "0원");
    MT.setText("out-paid", "0원");
    MT.setText("out-paid-note", "");
    MT.setText("out-taxable", "0원");
    MT.setText("out-computed", "0원");
    MT.setText("out-effective-rate", "0%");
    MT.setText("out-standard-badge", "-");
    var badge = document.getElementById("out-status-badge");
    if (badge) {
      badge.textContent = "대기";
      badge.className = "badge";
    }
    document.getElementById("yearend-breakdown").innerHTML = "";
    MT.setText("out-formula", "-");
    document.getElementById("yearend-note").innerHTML = msgHtml || "";
  }

  function compute() {
    var grossManwon = MT.parseNum(document.getElementById("gross").value);
    var gross = grossManwon * 10000;
    if (gross <= 0) {
      renderZero('<div class="notice notice--grey"><span class="notice-icon">i</span><span>연간 총급여를 입력하면 예상 환급액을 계산해 드려요.</span></div>');
      return;
    }

    var family = Number(document.getElementById("family").value) || 1;
    var children = Number(document.getElementById("children").value) || 0;
    var credit = MT.parseNum(document.getElementById("credit").value);
    var debit = MT.parseNum(document.getElementById("debit").value);
    var traditional = MT.parseNum(document.getElementById("traditional").value);
    var transit = MT.parseNum(document.getElementById("transit").value);
    var pension = MT.parseNum(document.getElementById("pension").value);
    var pensionWithIrp = document.getElementById("pensionIrp").checked;
    var medical = MT.parseNum(document.getElementById("medical").value);
    var rent = MT.parseNum(document.getElementById("rent").value);
    var rentEligible = document.getElementById("rentEligible").checked;
    var donation = MT.parseNum(document.getElementById("donation").value);
    var paidManwon = MT.parseNum(document.getElementById("paidIncomeTax").value);

    var r = C.calcYearendRefund({
      gross: gross,
      family: family,
      children: children,
      credit: credit,
      debit: debit,
      traditional: traditional,
      transit: transit,
      pension: pension,
      pensionWithIrp: pensionWithIrp,
      medical: medical,
      rent: rent,
      rentEligible: rentEligible,
      donation: donation,
      paidIncomeTax: paidManwon * 10000
    });

    var isRefund = r.diff >= 0;

    MT.setText("out-refund", MT.fmt(Math.abs(r.diff)));
    MT.setText("out-result-label", isRefund ? "예상 환급액" : "예상 추가 납부액");
    MT.setText("out-determined", MT.won(r.totalDetermined));
    MT.setText("out-paid", MT.won(r.totalPaid));
    MT.setText("out-paid-note", r.autoPaid ? " (급여 기준 자동 추정)" : " (직접 입력)");
    MT.setText("out-taxable", MT.won(r.taxableBase));
    MT.setText("out-computed", MT.won(r.computedTax));
    MT.setText("out-effective-rate", (r.effectiveRate * 100).toFixed(1) + "%");
    MT.setText("out-standard-badge", r.useStandard ? "표준세액공제 적용" : "특별소득·세액공제 적용");

    var badge = document.getElementById("out-status-badge");
    badge.textContent = isRefund ? "환급 예상" : "추가 납부";
    badge.className = "badge " + (isRefund ? "badge--green" : "badge--red");

    var rows = [
      ["총급여 (비과세 제외)", MT.won(r.gross), ""],
      ["− 근로소득공제", MT.won(r.earnedDeduction), "구간별 70~2% · 최대 2,000만 원"],
      ["= 근로소득금액", MT.won(r.earnedIncome), ""],
      ["− 기본공제 (1명당 150만 원)", MT.won(r.basicDeduction), "공제대상 가족 " + r.family + "명"],
      ["− 국민연금 보험료 공제", MT.won(r.pensionInsurance), "근로자 본인 부담분"],
      [
        r.useStandard ? "− 건강·장기요양·고용보험료 공제 (미적용)" : "− 건강·장기요양·고용보험료 공제",
        MT.won(r.specialDeduction),
        r.useStandard ? "표준세액공제가 더 유리해 미적용" : "특별소득공제"
      ],
      ["− 신용카드 등 소득공제", MT.won(r.cardDeduction), "총급여 25% 초과분 · 2026년 사용분"],
      ["= 과세표준", MT.won(r.taxableBase), "한계세율 " + (r.marginalRate * 100).toFixed(0) + "%"],
      ["산출세액", MT.won(r.computedTax), "과세표준 × 6~45% − 누진공제"],
      ["− 근로소득세액공제", MT.won(r.earnedCredit), "산출세액의 55% / 30% · 총급여별 한도"],
      ["− 자녀세액공제", MT.won(r.childCredit), r.children > 0 ? "자녀 " + r.children + "명" : "해당 없음"],
      ["− 연금계좌 세액공제", MT.won(r.pensionCredit), "공제율 " + (r.pensionRate * 100).toFixed(0) + "% · 납입 인정 " + MT.won(r.pensionBase)],
      ["− 의료비 세액공제", MT.won(r.medicalCredit), "총급여 3% 초과분 15% · 한도 700만 원"],
      ["− 월세 세액공제", MT.won(r.rentCredit), "연 1,000만 원 한도 · 15%/17%"],
      ["− 기부금 세액공제", MT.won(r.donationCredit), "1천만 원 이하 15%, 초과 30%"],
      ["− 표준세액공제", MT.won(r.standardCredit), r.useStandard ? "13만 원" : "특별공제 적용으로 미적용"]
    ];
    var html = "";
    rows.forEach(function (row) {
      html += '<li><span class="bd-label"><span class="dot"></span>' + row[0] + '</span><span class="bd-value">' + row[1] + "</span></li>";
    });
    html += '<li class="total"><span class="bd-label">결정세액 (소득세)</span><span class="bd-value">' + MT.won(r.determinedTax) + "</span></li>";
    html += '<li><span class="bd-label"><span class="dot" style="background:#00b386"></span>+ 지방소득세 (결정세액의 10%)</span><span class="bd-value">' + MT.won(r.localTax) + "</span></li>";
    html += '<li class="total"><span class="bd-label">결정세액 합계</span><span class="bd-value">' + MT.won(r.totalDetermined) + "</span></li>";
    html += '<li><span class="bd-label"><span class="dot" style="background:#ff8a00"></span>기납부세액' + (r.autoPaid ? " (자동 추정)" : " (직접 입력)") + '</span><span class="bd-value">' + MT.won(r.totalPaid) + "</span></li>";
    html += '<li class="total"><span class="bd-label">' + (isRefund ? "예상 환급액" : "예상 추가 납부액") + '</span><span class="bd-value">' + MT.won(Math.abs(r.diff)) + "</span></li>";
    document.getElementById("yearend-breakdown").innerHTML = html;

    MT.setText(
      "out-formula",
      "산출세액 " + MT.won(r.computedTax) + " − 세액공제 " + MT.won(r.totalCredit) +
      " = 결정세액 " + MT.won(r.determinedTax) + " (+ 지방세 → " + MT.won(r.totalDetermined) + "). 기납부세액 " +
      MT.won(r.totalPaid) + "와 비교하면 " + (isRefund ? "환급 " : "추가 납부 ") + MT.won(Math.abs(r.diff)) + "."
    );

    var notes = "";
    if (r.autoPaid) {
      notes += '<div class="notice notice--grey"><span class="notice-icon">i</span><span>기납부세액은 <strong>급여만 기준으로 자동 추정</strong>했어요(기본공제·4대보험료·근로소득세액공제만 반영). 급여명세서나 원천징수영수증의 기납부 소득세를 직접 넣으면 더 정확해요.</span></div>';
    }
    if (r.useStandard) {
      notes += '<div class="notice"><span class="notice-icon">!</span><span>특별소득공제·특별세액공제 합계보다 <strong>표준세액공제(13만 원)</strong>가 유리해 표준세액공제를 적용했어요.</span></div>';
    }
    if (rent > 0 && gross > 80000000) {
      notes += '<div class="notice notice--red"><span class="notice-icon">!</span><span>총급여 8,000만 원을 넘어 <strong>월세 세액공제가 적용되지 않았어요.</strong></span></div>';
    }
    if (rent > 0 && rentEligible && gross <= 80000000 && rent > 10000000) {
      notes += '<div class="notice notice--grey"><span class="notice-icon">i</span><span>월세액은 연 <strong>1,000만 원 한도</strong>까지만 공제 대상이에요.</span></div>';
    }
    if ((credit + debit + traditional + transit) > 0 && r.cardEligible <= r.cardThreshold) {
      notes += '<div class="notice"><span class="notice-icon">!</span><span>카드 사용액이 최저사용금액(총급여 25% = ' + MT.won(r.cardThreshold) + ')을 넘지 못해 소득공제가 0원이에요.</span></div>';
    }
    if (!notes) {
      notes = '<div class="notice notice--grey"><span class="notice-icon">i</span><span>교육비·보장성보험료·출산입양 공제 등은 이 계산기에 반영되지 않았어요. 결과는 참고용 추정치예요.</span></div>';
    } else {
      notes += '<div class="notice notice--grey"><span class="notice-icon">i</span><span>교육비·보장성보험료·출산입양 공제 등은 이 계산기에 반영되지 않았어요. 결과는 참고용 추정치예요.</span></div>';
    }
    document.getElementById("yearend-note").innerHTML = notes;
  }

  MT.bindForm(form, compute);
})();
