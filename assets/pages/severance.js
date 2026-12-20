/* 퇴직금 모의 계산기 페이지 스크립트 */
(function () {
  "use strict";
  var C = window.CalcCore;
  var MT = window.MT;
  var form = document.getElementById("calc-form");
  if (!C || !MT || !form) return;

  function setZeroNotes(noteHtml) {
    MT.setText("out-severance", "0");
    MT.setText("out-tenure-days", "0일");
    MT.setText("out-tenure-days-2", "0일");
    MT.setText("out-tenure-years", "0년");
    MT.setText("out-period-days", "-");
    MT.setText("out-daily-avg", "0원");
    MT.setText("out-base-daily", "0원");
    MT.setText("out-base-daily-2", "0원");
    MT.setText("out-formula", "-");
    document.getElementById("severance-note").innerHTML = noteHtml;
  }

  function compute() {
    var startDate = document.getElementById("startDate").value;
    var endDate = document.getElementById("endDate").value;
    var gross3 = MT.parseNum(document.getElementById("last3MonthsGross").value);
    var periodDays = MT.parseNum(document.getElementById("periodDays").value);
    var ordinaryMonthly = MT.parseNum(document.getElementById("ordinaryMonthly").value);

    var r = C.calcSeverance({
      startDate: startDate,
      endDate: endDate,
      last3MonthsGross: gross3,
      periodDays: periodDays,
      ordinaryMonthlyWage: ordinaryMonthly
    });

    if (!r.valid) {
      setZeroNotes('<div class="notice notice--red"><span class="notice-icon">!</span><span>입사일과 퇴직일을 확인해 주세요. 입사일이 퇴직일보다 늦을 수 없어요.</span></div>');
      return;
    }
    if (gross3 <= 0) {
      setZeroNotes('<div class="notice notice--grey"><span class="notice-icon">i</span><span>최근 3개월 임금총액을 입력하면 퇴직금을 계산해 드려요.</span></div>');
      return;
    }

    MT.setText("out-severance", MT.fmt(r.severance));
    MT.setText("out-tenure-days", MT.fmt(r.tenureDays) + "일");
    MT.setText("out-tenure-days-2", MT.fmt(r.tenureDays) + "일");
    MT.setText("out-tenure-years", r.tenureYears.toFixed(2) + "년");
    MT.setText("out-period-days", r.avgPeriodDays + "일");
    MT.setText("out-daily-avg", MT.won(Math.floor(r.dailyAvgWage)));
    MT.setText("out-base-daily", MT.won(Math.floor(r.baseDailyWage)));
    MT.setText("out-base-daily-2", MT.won(Math.floor(r.baseDailyWage)));
    MT.setText(
      "out-formula",
      MT.fmt(Math.floor(r.baseDailyWage)) + "원 × 30일 × (" + MT.fmt(r.tenureDays) + "일 ÷ 365일) = " + MT.won(r.severance)
    );

    var badges = document.getElementById("out-base-badge");
    if (badges) {
      badges.textContent = r.usedOrdinary ? "통상임금 기준 적용" : "평균임금 기준";
      badges.className = "badge " + (r.usedOrdinary ? "badge--orange" : "badge--blue");
    }

    var note = "";
    if (!r.eligible) {
      note = '<div class="notice notice--red"><span class="notice-icon">!</span><span><strong>재직기간이 1년 미만(' + MT.fmt(r.tenureDays) + '일)</strong>이라 퇴직금 지급 대상이 아니에요. 계속근로기간이 1년 이상이어야 퇴직금이 발생해요.</span></div>';
    } else if (r.usedOrdinary) {
      note = '<div class="notice"><span class="notice-icon">!</span><span>평균임금보다 <strong>통상임금 환산일급</strong>이 더 높아 통상임금 기준으로 계산했어요. (통상임금 월액 ÷ 209시간 × 8시간)</span></div>';
    } else {
      note = '<div class="notice notice--grey"><span class="notice-icon">i</span><span>세전 퇴직금이에요. 퇴직소득세는 근무연수·퇴직금 규모에 따라 달라지며, 여기에는 반영하지 않았어요.</span></div>';
    }
    document.getElementById("severance-note").innerHTML = note;
  }

  MT.bindForm(form, compute);
})();
