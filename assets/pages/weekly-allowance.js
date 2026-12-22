/* 주휴수당 계산기 페이지 스크립트 */
(function () {
  "use strict";
  var C = window.CalcCore;
  var MT = window.MT;
  var form = document.getElementById("calc-form");
  if (!C || !MT || !form) return;

  function fmtHours(h) {
    return (Math.round(h * 100) / 100).toLocaleString("ko-KR") + "시간";
  }

  function compute() {
    var wage = MT.parseNum(document.getElementById("hourlyWage").value);
    var weeklyHours = MT.parseNum(document.getElementById("weeklyHours").value);
    var attended = document.getElementById("attended").checked;

    var r = C.calcWeeklyAllowance({
      hourlyWage: wage,
      weeklyHours: weeklyHours,
      attended: attended
    });

    MT.setText("out-weekly-allowance", MT.fmt(r.weeklyAllowance));
    MT.setText("out-holiday-hours", fmtHours(r.holidayHours));
    MT.setText("out-weekly-hours", fmtHours(r.weeklyHoursInput));
    MT.setText("out-weekly-pay", MT.won(r.weeklyPay));
    MT.setText("out-monthly-allowance", MT.won(r.monthlyAllowance));
    MT.setText("out-monthly-pay", MT.won(r.monthlyPay));
    MT.setText("out-effective-hourly", MT.won(Math.round(r.effectiveHourly)));
    MT.setText("out-wage-badge", "시급 " + MT.won(r.hourlyWage));

    var badge = document.getElementById("out-eligible-badge");
    badge.textContent = r.eligible ? "지급 대상 · 주휴수당 발생" : "지급 대상 아님";
    badge.className = "badge " + (r.eligible ? "badge--blue" : "badge--red");

    var rows = [];
    rows.push(["시급", MT.won(r.hourlyWage), "2026년 최저임금 10,320원"]);
    rows.push(["1주 소정근로시간 (4주 평균)", fmtHours(r.weeklyHoursInput), r.over40 > 0 ? "40시간 초과분 " + fmtHours(r.over40) + "은 주휴 계산 제외" : "계약서상 정한 시간"]);
    if (r.eligible) {
      rows.push(["주휴시간 = 주 소정근로 ÷ 40 × 8", fmtHours(r.holidayHours), "최대 8시간"]);
      rows.push(["주휴수당 = 주휴시간 × 시급", MT.won(r.weeklyAllowance), "1주 기준 (세전)"]);
      rows.push(["주휴 포함 주급 (근로 + 주휴)", MT.won(r.weeklyPay), "근로 " + MT.won(r.weeklyWorkPay) + " + 주휴 " + MT.won(r.weeklyAllowance)]);
      rows.push(["월 환산 주휴수당 (× 4.345주)", MT.won(r.monthlyAllowance), "365 ÷ 7 ÷ 12 = 4.3452주"]);
      rows.push(["월 예상 급여 (주휴 포함)", MT.won(r.monthlyPay), "세전 기준"]);
      rows.push(["주휴 포함 실질 시급", MT.won(Math.round(r.effectiveHourly)), "주급 ÷ 1주 소정근로시간"]);
    } else {
      rows.push(["주휴수당", "0원", "지급 요건 미충족"]);
    }
    var html = "";
    rows.forEach(function (row, idx) {
      var cls = (r.eligible && (idx === 3 || idx === 6)) ? ' class="total"' : "";
      html += "<li" + cls + '><span class="bd-label"><span class="dot"></span>' + row[0] + '</span><span class="bd-value">' + row[1] + "</span></li>";
    });
    document.getElementById("allowance-breakdown").innerHTML = html;

    if (r.eligible) {
      MT.setText(
        "out-formula",
        "(" + fmtHours(r.weeklyHoursInput) + " ÷ 40시간) × 8시간 × " + MT.won(r.hourlyWage) +
        " = 주휴 " + fmtHours(r.holidayHours) + " · 주휴수당 " + MT.won(r.weeklyAllowance) +
        " (월 환산 " + MT.won(r.monthlyAllowance) + ")"
      );
    } else {
      MT.setText("out-formula", "지급 요건(주 15시간 이상 · 소정근로일 개근)을 충족하면 주휴수당이 계산돼요.");
    }

    var notes = "";
    if (r.weeklyHoursInput <= 0 || r.hourlyWage <= 0) {
      notes += '<div class="notice notice--grey"><span class="notice-icon">i</span><span>시급과 1주 소정근로시간을 입력하면 주휴수당을 계산해 드려요.</span></div>';
    } else if (!r.meets15) {
      notes += '<div class="notice notice--red"><span class="notice-icon">!</span><span><strong>4주 평균 1주 소정근로시간이 15시간 미만</strong>(' + fmtHours(r.weeklyHoursInput) + ')이라 주휴수당 지급 대상이 아니에요. 정확히 15시간은 대상에 포함돼요.</span></div>';
    } else if (!r.attended) {
      notes += '<div class="notice notice--red"><span class="notice-icon">!</span><span><strong>이번 주 소정근로일에 결근</strong>이 있어 주휴수당이 발생하지 않아요. 지각·조퇴·연차 사용은 결근으로 보지 않아요.</span></div>';
    }
    if (r.over40 > 0) {
      notes += '<div class="notice notice--grey"><span class="notice-icon">i</span><span>주 40시간을 넘는 <strong>' + fmtHours(r.over40) + '</strong>은 주휴수당 계산에서 제외돼요(40시간 상한). 초과분은 연장근로수당으로 따로 지급돼요.</span></div>';
    }
    if (r.belowMinWage) {
      notes += '<div class="notice notice--red"><span class="notice-icon">!</span><span>입력한 시급이 <strong>2026년 최저임금 10,320원</strong>보다 낮아요. 2026년 최저임금은 모든 사업장에 적용돼요.</span></div>';
    }
    notes += '<div class="notice notice--grey"><span class="notice-icon">i</span><span>세전 금액이에요. 5인 미만 사업장도 주휴수당은 똑같이 적용돼요. 월 환산은 1년 평균 주 수 4.345주(365÷7÷12) 기준이에요.</span></div>';
    document.getElementById("allowance-note").innerHTML = notes;

    // 시급별 주휴수당 표 (15·20·25·30·35·40시간)
    var hoursList = [15, 20, 25, 30, 35, 40];
    var tableHtml = "";
    hoursList.forEach(function (h) {
      var x = C.calcWeeklyAllowance({ hourlyWage: wage, weeklyHours: h, attended: true });
      var hl = Math.abs(h - r.weeklyHoursInput) < 0.5 ? ' class="is-highlight"' : "";
      tableHtml +=
        "<tr" + hl + "><td>" + h + "시간</td><td>" + fmtHours(x.holidayHours) + "</td>" +
        "<td>" + MT.won(x.weeklyAllowance) + "</td><td>" + MT.won(x.monthlyAllowance) + "</td>" +
        "<td>" + MT.won(x.monthlyPay) + "</td></tr>";
    });
    document.getElementById("out-wage-table").innerHTML = tableHtml;
    MT.setText("out-wage-table-caption", "시급 " + MT.won(wage) + " 기준 주휴수당");
  }

  var preset = document.getElementById("minWagePreset");
  if (preset) {
    preset.addEventListener("change", function () {
      if (preset.value) {
        document.getElementById("hourlyWage").value = Number(preset.value).toLocaleString("ko-KR");
        compute();
      }
    });
  }

  MT.bindForm(form, compute);
})();
