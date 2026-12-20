/**
 * 머니툴즈 계산 엔진 (calc-core.js)
 * - 모든 계산은 브라우저 안에서만 실행됩니다. (서버 전송 없음)
 * - 각 함수는 입력 객체를 받아 결과 객체를 돌려주는 순수 함수입니다.
 * - 기준: 2026년 12월 (2026년 귀속 / 2026년 이직자 기준, 2027년 예상치 별도 표기)
 */
(function (global, factory) {
  var core = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = core;
  }
  if (global) {
    global.CalcCore = core;
  }
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  /* ───────────────────────── 공통 유틸 ───────────────────────── */
  function num(v) {
    var n = Number(v);
    return isFinite(n) ? n : 0;
  }
  function clamp(v, lo, hi) {
    return Math.min(Math.max(v, lo), hi);
  }
  function floor10(v) {
    return Math.floor((v + 1e-7) / 10) * 10;
  }
  function parseDateLocal(str) {
    if (!str) return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str).trim());
    if (!m) return null;
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return isNaN(d.getTime()) ? null : d;
  }
  var MS_PER_DAY = 24 * 60 * 60 * 1000;

  /* ═════════════════════════ 1. 연봉 실수령액 ═════════════════════════ */

  var SALARY_RULES = {
    "2026": {
      label: "2026년",
      pension: 0.0475,        // 국민연금 9.5% 중 근로자 4.75%
      health: 0.03595,        // 건강보험 7.19% 중 근로자 3.595%
      ltcRate: 0.1314,        // 장기요양 = 본인 건강보험료 × 13.14%
      employment: 0.009,      // 고용보험(실업급여) 1.8% 중 근로자 0.9%
      pensionCap: 6590000,    // 기준소득월액 상한 (2026.7.1~2027.6.30)
      pensionFloor: 410000,   // 기준소득월액 하한
      mealMonthly: 200000     // 비과세 식대 한도 (월)
    },
    "2027": {
      label: "2027년 예상",
      pension: 0.05,          // 국민연금 10.0% 중 근로자 5.0% (확정)
      health: 0.03595,        // 건강보험 7.19% 동결 (확정)
      ltcRate: 0.139,         // 장기요양 = 건강보험료 × 13.90% (확정)
      employment: 0.009,      // 고용보험 1.8% 유지 가정 (2.0% 인상안은 미확정)
      pensionCap: 6590000,    // 2027년 상한은 추후 고시 예정 → 2026년 값 임시 적용
      pensionFloor: 410000,
      mealMonthly: 200000
    }
  };

  // 종합소득세 기본세율 (소득세법 제55조, 2023~2026 귀속 동일)
  var TAX_BRACKETS = [
    { upTo: 14000000, rate: 0.06, deduction: 0 },
    { upTo: 50000000, rate: 0.15, deduction: 1260000 },
    { upTo: 88000000, rate: 0.24, deduction: 5760000 },
    { upTo: 150000000, rate: 0.35, deduction: 15440000 },
    { upTo: 300000000, rate: 0.38, deduction: 19940000 },
    { upTo: 500000000, rate: 0.40, deduction: 25940000 },
    { upTo: 1000000000, rate: 0.42, deduction: 35940000 },
    { upTo: Infinity, rate: 0.45, deduction: 65940000 }
  ];

  function earnedIncomeDeduction(gross) {
    var d;
    if (gross <= 5000000) d = gross * 0.70;
    else if (gross <= 15000000) d = 3500000 + (gross - 5000000) * 0.40;
    else if (gross <= 45000000) d = 7500000 + (gross - 15000000) * 0.15;
    else if (gross <= 100000000) d = 12000000 + (gross - 45000000) * 0.05;
    else d = 14750000 + (gross - 100000000) * 0.02;
    return Math.min(d, 20000000);
  }

  function incomeTaxAmount(taxBase) {
    if (taxBase <= 0) return 0;
    for (var i = 0; i < TAX_BRACKETS.length; i++) {
      var b = TAX_BRACKETS[i];
      if (taxBase <= b.upTo) {
        return Math.max(0, Math.floor(taxBase * b.rate - b.deduction));
      }
    }
    return 0;
  }

  function marginalRate(taxBase) {
    if (taxBase <= 0) return 0;
    for (var i = 0; i < TAX_BRACKETS.length; i++) {
      if (taxBase <= TAX_BRACKETS[i].upTo) return TAX_BRACKETS[i].rate;
    }
    return 0.45;
  }

  function calcSalary(opts) {
    opts = opts || {};
    var annualGross = Math.max(0, num(opts.annualGross));
    var family = clamp(Math.round(num(opts.family) || 1), 1, 11);
    var useMeal = !!opts.meal;
    var yearKey = String(opts.year || "2026");
    var R = SALARY_RULES[yearKey] || SALARY_RULES["2026"];

    var mealAnnual = useMeal ? Math.min(annualGross, R.mealMonthly * 12) : 0;
    var annualTaxable = Math.max(0, annualGross - mealAnnual);
    var monthlyTaxable = annualTaxable / 12;

    // ── 4대보험 (월 기준, 10원 미만 절사) ──
    var pensionBase = monthlyTaxable > 0
      ? clamp(monthlyTaxable, R.pensionFloor, R.pensionCap)
      : 0;
    var pensionM = floor10(pensionBase * R.pension);
    var healthM = floor10(monthlyTaxable * R.health);
    var ltcM = floor10(healthM * R.ltcRate);
    var employM = floor10(monthlyTaxable * R.employment);

    var insuranceMonthly = pensionM + healthM + ltcM + employM;
    var insuranceAnnual = insuranceMonthly * 12;

    // ── 소득세 (연간 연말정산 기준 간이 추정) ──
    var earnedDed = earnedIncomeDeduction(annualTaxable);
    var earnedIncome = Math.max(0, annualTaxable - earnedDed);
    var personalDed = 1500000 * family;
    // 국민연금·건강보험·장기요양·고용보험 근로자 부담분은 보험료 소득공제 대상
    var taxBase = Math.max(0, earnedIncome - personalDed - insuranceAnnual);
    var computedTax = incomeTaxAmount(taxBase);

    var credit;
    if (computedTax <= 1300000) credit = computedTax * 0.55;
    else credit = 715000 + (computedTax - 1300000) * 0.30;
    var creditLimit =
      annualTaxable <= 33000000 ? 740000 :
      annualTaxable <= 70000000 ? 660000 :
      annualTaxable <= 120000000 ? 500000 : 200000;
    credit = Math.min(credit, creditLimit);

    var standardCredit = 130000; // 표준세액공제
    var determinedTax = Math.max(0, Math.floor(computedTax - credit - standardCredit));
    var localTax = floor10(determinedTax * 0.1);

    var taxAnnual = determinedTax + localTax;
    var totalDeductionAnnual = insuranceAnnual + taxAnnual;
    var netAnnual = Math.max(0, annualGross - totalDeductionAnnual);

    return {
      yearKey: yearKey,
      ruleLabel: R.label,
      annualGross: annualGross,
      monthlyGross: annualGross / 12,
      mealAnnual: mealAnnual,
      annualTaxable: annualTaxable,
      monthlyTaxable: monthlyTaxable,
      family: family,
      earnedIncomeDeduction: earnedDed,
      personalDeduction: personalDed,
      taxBase: taxBase,
      computedTax: computedTax,
      earnedTaxCredit: Math.floor(credit),
      determinedTax: determinedTax,
      localTax: localTax,
      taxAnnual: taxAnnual,
      marginalRate: marginalRate(taxBase),
      insuranceAnnual: insuranceAnnual,
      insuranceMonthly: insuranceMonthly,
      totalDeductionAnnual: totalDeductionAnnual,
      netAnnual: netAnnual,
      netMonthly: Math.round(netAnnual / 12),
      effectiveDeductionRate: annualGross > 0 ? totalDeductionAnnual / annualGross : 0,
      monthly: {
        pension: pensionM,
        health: healthM,
        ltc: ltcM,
        employment: employM,
        insurance: insuranceMonthly,
        incomeTax: Math.round(determinedTax / 12),
        localTax: Math.round(localTax / 12),
        tax: Math.round(determinedTax / 12) + Math.round(localTax / 12),
        total: pensionM + healthM + ltcM + employM + Math.round(determinedTax / 12) + Math.round(localTax / 12),
        pensionBase: pensionBase
      },
      annual: {
        pension: pensionM * 12,
        health: healthM * 12,
        ltc: ltcM * 12,
        employment: employM * 12,
        incomeTax: determinedTax,
        localTax: localTax
      }
    };
  }

  /* ═════════════════════════ 2. 실업급여 (구직급여) ═════════════════════════ */

  var UNEMPLOYMENT_RULES = {
    "2026": {
      label: "2026년 이직자 기준",
      dailyCapBase: 113500,  // 기초일액 상한 (1일 8시간) → 60% = 68,100원
      rate: 0.6,
      minHourlyWage: 10320,  // 2026년 최저임금
      minRatio: 0.8,         // 최저임금의 80%
      standardHours: 8
    }
  };

  // 소정급여일수 (고용보험법 별표 1) — 이직 당시 연령 × 피보험 가입기간
  function unemploymentDays(age, insuredMonths, disabled) {
    var senior = age >= 50 || !!disabled;
    if (insuredMonths < 12) return 120;
    if (insuredMonths < 36) return senior ? 180 : 150;
    if (insuredMonths < 60) return senior ? 210 : 180;
    if (insuredMonths < 120) return senior ? 240 : 210;
    return senior ? 270 : 240;
  }

  function calcUnemployment(opts) {
    opts = opts || {};
    var R = UNEMPLOYMENT_RULES["2026"];
    var gross3 = Math.max(0, num(opts.last3MonthsGross));
    var periodDays = clamp(Math.round(num(opts.periodDays) || 91), 28, 92);
    var hours = clamp(num(opts.hours) || 8, 1, 12);
    var age = Math.max(0, Math.round(num(opts.age)));
    var insuredMonths = Math.max(0, Math.round(num(opts.insuredMonths)));
    var disabled = !!opts.disabled;

    var dailyAvgWage = periodDays > 0 ? gross3 / periodDays : 0;

    // 1일 소정근로시간에 비례해 상한·하한을 환산 (8시간이면 68,100 / 66,048)
    var hourScale = hours / R.standardHours;
    var baseCap = R.dailyCapBase * hourScale;               // 113,500 × (시간/8)
    var cap = Math.floor(baseCap * R.rate);                 // 8시간 → 68,100
    var floorMin = Math.floor(R.minHourlyWage * hours * R.minRatio); // 8시간 → 66,048

    var baseDailyWage = Math.min(dailyAvgWage, baseCap);
    var rawBenefit = Math.floor(baseDailyWage * R.rate);
    var dailyBenefit = rawBenefit;
    var appliedRule = "기본(평균임금의 60%)";
    if (dailyBenefit > cap) dailyBenefit = cap;
    if (dailyBenefit < floorMin) dailyBenefit = floorMin;
    if (dailyBenefit > cap) dailyBenefit = cap;
    if (dailyAvgWage > baseCap || rawBenefit >= cap) {
      appliedRule = "상한액 적용";
    } else if (rawBenefit < floorMin) {
      appliedRule = "하한액 적용";
    }

    var payDays = unemploymentDays(age, insuredMonths, disabled);
    var total = dailyBenefit * payDays;

    return {
      ruleLabel: R.label,
      dailyAvgWage: dailyAvgWage,
      baseDailyWage: baseDailyWage,
      rawBenefit: rawBenefit,
      cap: cap,
      floor: floorMin,
      dailyBenefit: dailyBenefit,
      appliedRule: appliedRule,
      payDays: payDays,
      total: total,
      senior: age >= 50 || disabled,
      hours: hours,
      age: age,
      insuredMonths: insuredMonths,
      // 약 30일 기준 월 수령액 참고치
      monthlyApprox: Math.round(dailyBenefit * 30)
    };
  }

  /* ═════════════════════════ 3. 연말정산 카드 소득공제 ═════════════════════════ */

  function calcCardDeduction(opts) {
    opts = opts || {};
    var gross = Math.max(0, num(opts.gross));
    var credit = Math.max(0, num(opts.credit));
    var debit = Math.max(0, num(opts.debit));           // 체크카드·현금영수증·선불카드
    var traditional = Math.max(0, num(opts.traditional)); // 전통시장
    var transit = Math.max(0, num(opts.transit));       // 대중교통
    var cultureInput = Math.max(0, num(opts.culture));  // 도서·공연·영화·수영장 등
    var children = clamp(Math.round(num(opts.children)), 0, 2);
    var ruleYear = String(opts.ruleYear || "2026");     // "2025" | "2026"

    var over70 = gross > 70000000;
    var culture = over70 ? 0 : cultureInput;           // 문화체육 30%는 총급여 7천 이하만

    var threshold = gross * 0.25;                       // 최저사용금액
    var eligible = credit + debit + traditional + transit + culture;
    var remaining = Math.min(threshold, eligible);

    // 최저사용금액은 공제율이 낮은 순서대로 차감: 신용카드 → 체크·현금(+문화) → 전통시장 → 대중교통
    function consume(amount) {
      var used = Math.min(amount, remaining);
      remaining -= used;
      return amount - used;
    }
    var creditOver = consume(credit);
    var debitGroupOver = consume(debit + culture);      // 체크·현금·문화 모두 30%
    var traditionalOver = consume(traditional);
    var transitOver = consume(transit);

    var calculated = creditOver * 0.15 + debitGroupOver * 0.30 + traditionalOver * 0.40 + transitOver * 0.40;

    // 기본한도
    var baseLimit = over70 ? 2500000 : 3000000;
    var childBonus = 0;
    if (ruleYear === "2026") {
      // 2026년 사용분(2027년 초 연말정산)부터 자녀 1명당 기본한도 가산
      if (children >= 2) childBonus = over70 ? 500000 : 1000000;
      else if (children === 1) childBonus = over70 ? 250000 : 500000;
    }
    baseLimit += childBonus;
    var baseDeduction = Math.min(calculated, baseLimit);
    var excess = Math.max(0, calculated - baseLimit);

    // 추가한도: 전통시장·대중교통(+7천 이하 문화체육) 공제액 합계 기준
    var extraPool = traditionalOver * 0.40 + transitOver * 0.40 + (over70 ? 0 : debitGroupOver * 0.30);
    var extraLimit = over70 ? 2000000 : 3000000;
    var extraDeduction = Math.min(excess, extraPool, extraLimit);

    var total = Math.floor(baseDeduction + extraDeduction);

    // 세금 절감 추정 (총급여 기준 단순 과세표준 → 한계세율 + 지방소득세 10%)
    var earnedDed = earnedIncomeDeduction(gross);
    var approxInsurance = gross * 0.097174;
    var approxTaxBase = Math.max(0, gross - earnedDed - 1500000 - approxInsurance);
    var rate = marginalRate(approxTaxBase);
    var saving = Math.round(total * rate * 1.1);

    return {
      ruleYear: ruleYear,
      gross: gross,
      threshold: threshold,
      eligible: eligible,
      creditOver: creditOver,
      debitGroupOver: debitGroupOver,
      traditionalOver: traditionalOver,
      transitOver: transitOver,
      calculated: calculated,
      baseLimit: baseLimit,
      childBonus: childBonus,
      baseDeduction: baseDeduction,
      excess: excess,
      extraPool: extraPool,
      extraLimit: extraLimit,
      extraDeduction: extraDeduction,
      total: total,
      marginalRate: rate,
      estimatedSaving: saving,
      over70: over70,
      cultureApplied: culture
    };
  }

  /* ═════════════════════════ 4. 대출 이자 ═════════════════════════ */

  function buildLoanSchedule(principal, annualRate, months, method) {
    principal = Math.max(0, num(principal));
    annualRate = Math.max(0, num(annualRate));
    months = Math.max(1, Math.round(num(months)));
    var r = annualRate / 100 / 12;
    var rows = [];
    var balance = principal;

    if (principal <= 0) {
      return { method: method, rows: [], totalInterest: 0, totalPayment: 0, firstPayment: 0, lastPayment: 0, monthlyPayment: 0, averagePayment: 0 };
    }

    if (method === "equalPayment") {
      // 원리금균등: 매월 같은 금액
      var fixedPay;
      if (r === 0) fixedPay = principal / months;
      else fixedPay = (principal * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
      fixedPay = Math.round(fixedPay);
      for (var i = 1; i <= months; i++) {
        var interest = Math.round(balance * r);
        var principalPart = fixedPay - interest;
        if (i === months || principalPart > balance) principalPart = balance;
        if (principalPart < 0) principalPart = 0;
        var pay = principalPart + interest;
        balance = Math.max(0, balance - principalPart);
        rows.push({ no: i, payment: pay, principal: principalPart, interest: interest, balance: balance });
      }
    } else if (method === "equalPrincipal") {
      // 원금균등: 원금을 매월 똑같이 나눠 상환 (이자는 점점 줄어듦)
      var basePrincipal = principal / months;
      for (var j = 1; j <= months; j++) {
        var interest2 = Math.round(balance * r);
        var principalPart2 = j === months ? balance : Math.round(basePrincipal);
        if (principalPart2 > balance) principalPart2 = balance;
        var pay2 = principalPart2 + interest2;
        balance = Math.max(0, balance - principalPart2);
        rows.push({ no: j, payment: pay2, principal: principalPart2, interest: interest2, balance: balance });
      }
    } else {
      // 만기일시: 매월 이자만 내고 원금은 마지막 달에 한 번에
      for (var k = 1; k <= months; k++) {
        var interest3 = Math.round(balance * r);
        var principalPart3 = k === months ? balance : 0;
        var pay3 = principalPart3 + interest3;
        balance = Math.max(0, balance - principalPart3);
        rows.push({ no: k, payment: pay3, principal: principalPart3, interest: interest3, balance: balance });
      }
    }

    var totalInterest = 0;
    var totalPayment = 0;
    for (var n = 0; n < rows.length; n++) {
      totalInterest += rows[n].interest;
      totalPayment += rows[n].payment;
    }

    return {
      method: method,
      rows: rows,
      totalInterest: totalInterest,
      totalPayment: totalPayment,
      firstPayment: rows[0].payment,
      lastPayment: rows[rows.length - 1].payment,
      monthlyPayment: method === "equalPayment" ? rows[0].payment : null,
      averagePayment: Math.round(totalPayment / months)
    };
  }

  function calcLoan(opts) {
    opts = opts || {};
    var principal = Math.max(0, num(opts.principal));
    var annualRate = Math.max(0, num(opts.annualRate));
    var months = Math.max(1, Math.round(num(opts.months) || 12));

    var equalPayment = buildLoanSchedule(principal, annualRate, months, "equalPayment");
    var equalPrincipal = buildLoanSchedule(principal, annualRate, months, "equalPrincipal");
    var bullet = buildLoanSchedule(principal, annualRate, months, "bullet");

    return {
      principal: principal,
      annualRate: annualRate,
      months: months,
      equalPayment: equalPayment,
      equalPrincipal: equalPrincipal,
      bullet: bullet
    };
  }

  /* ═════════════════════════ 5. 청약 가점 ═════════════════════════ */

  function calcHousingScore(opts) {
    opts = opts || {};
    var under30Unmarried = !!opts.under30Unmarried;
    var ownYearsRaw = Math.max(0, num(opts.ownYears));
    var depositorYears = Math.max(0, Math.floor(num(opts.depositorYears)));
    var depositorMonths = clamp(Math.floor(num(opts.depositorMonths)), 0, 11);
    var dependentsRaw = clamp(Math.floor(num(opts.dependents)), 0, 6); // 6 = 6명 이상

    // ① 무주택기간 (32점)
    var ownScore, ownLabel;
    if (under30Unmarried) {
      ownScore = 0;
      ownLabel = "만 30세 미만 미혼 (0점)";
    } else if (ownYearsRaw < 1) {
      ownScore = 2;
      ownLabel = "1년 미만";
    } else {
      var y = Math.floor(ownYearsRaw);
      if (y >= 15) {
        ownScore = 32;
        ownLabel = "15년 이상";
      } else {
        ownScore = 2 + 2 * y;
        ownLabel = y + "년 이상 ~ " + (y + 1) + "년 미만";
      }
    }

    // ② 부양가족 수 (35점): 0명 5점 ~ 6명 이상 35점
    var dependentCount = dependentsRaw;
    var depScore = Math.min(35, 5 + 5 * dependentCount);
    var depLabel = dependentCount >= 6 ? "6명 이상" : dependentCount + "명";

    // ③ 청약통장 가입기간 (17점)
    var totalMonths = depositorYears * 12 + depositorMonths;
    var fundScore, fundLabel;
    if (totalMonths < 6) {
      fundScore = 1;
      fundLabel = "6개월 미만";
    } else {
      var fullYears = Math.floor(totalMonths / 12);
      fundScore = Math.min(17, 2 + fullYears);
      if (fullYears >= 15) fundLabel = "15년 이상";
      else if (fullYears === 0) fundLabel = "6개월 이상 ~ 1년 미만";
      else fundLabel = fullYears + "년 이상 ~ " + (fullYears + 1) + "년 미만";
    }

    var total = ownScore + depScore + fundScore;
    var grade =
      total >= 70 ? "최상위권" :
      total >= 50 ? "높은 편" :
      total >= 30 ? "보통" : "낮은 편";

    return {
      ownScore: ownScore,
      ownLabel: ownLabel,
      depScore: depScore,
      depLabel: depLabel,
      fundScore: fundScore,
      fundLabel: fundLabel,
      totalMonths: totalMonths,
      total: total,
      max: 84,
      percent: Math.round((total / 84) * 100),
      remaining: 84 - total,
      grade: grade
    };
  }

  /* ═════════════════════════ 6. 퇴직금 ═════════════════════════ */

  function calcSeverance(opts) {
    opts = opts || {};
    var start = parseDateLocal(opts.startDate);
    var end = parseDateLocal(opts.endDate);
    var gross3 = Math.max(0, num(opts.last3MonthsGross));
    var overrideDays = Math.round(num(opts.periodDays));
    var ordinaryMonthly = Math.max(0, num(opts.ordinaryMonthlyWage));

    var valid = !!(start && end && end.getTime() >= start.getTime());
    var tenureDays = 0;
    var avgPeriodDays = overrideDays > 0 ? overrideDays : 91;
    var threeMonthsBefore = null;

    if (start && end) {
      tenureDays = Math.round((end.getTime() - start.getTime()) / MS_PER_DAY) + 1;
      if (tenureDays < 0) tenureDays = 0;
      threeMonthsBefore = new Date(end.getFullYear(), end.getMonth() - 3, end.getDate());
      var autoDays = Math.round((end.getTime() - threeMonthsBefore.getTime()) / MS_PER_DAY);
      if (!(overrideDays > 0)) avgPeriodDays = autoDays > 0 ? autoDays : 91;
    }

    var dailyAvgWage = avgPeriodDays > 0 ? gross3 / avgPeriodDays : 0;
    var ordinaryDailyWage = ordinaryMonthly > 0 ? (ordinaryMonthly / 209) * 8 : 0;
    var usedOrdinary = ordinaryDailyWage > dailyAvgWage;
    var baseDailyWage = usedOrdinary ? ordinaryDailyWage : dailyAvgWage;

    var severance = baseDailyWage * 30 * (tenureDays / 365);
    var eligible = tenureDays >= 365;

    return {
      valid: valid,
      tenureDays: tenureDays,
      tenureYears: tenureDays / 365,
      avgPeriodDays: avgPeriodDays,
      autoPeriodDays: threeMonthsBefore && end ? Math.round((end.getTime() - threeMonthsBefore.getTime()) / MS_PER_DAY) : 91,
      dailyAvgWage: dailyAvgWage,
      ordinaryDailyWage: ordinaryDailyWage,
      usedOrdinary: usedOrdinary,
      baseDailyWage: baseDailyWage,
      severance: eligible ? Math.round(severance) : 0,
      severanceRaw: severance,
      eligible: eligible,
      monthlyOrdinary: ordinaryMonthly
    };
  }

  return {
    // 규칙/상수 (페이지 안내문에서도 사용)
    SALARY_RULES: SALARY_RULES,
    UNEMPLOYMENT_RULES: UNEMPLOYMENT_RULES,
    TAX_BRACKETS: TAX_BRACKETS,
    // 계산 함수
    calcSalary: calcSalary,
    calcUnemployment: calcUnemployment,
    unemploymentDays: unemploymentDays,
    calcCardDeduction: calcCardDeduction,
    calcLoan: calcLoan,
    buildLoanSchedule: buildLoanSchedule,
    calcHousingScore: calcHousingScore,
    calcSeverance: calcSeverance,
    // 유틸
    helpers: {
      earnedIncomeDeduction: earnedIncomeDeduction,
      incomeTaxAmount: incomeTaxAmount,
      marginalRate: marginalRate,
      parseDateLocal: parseDateLocal,
      floor10: floor10
    }
  };
});
