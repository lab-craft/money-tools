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
      dailyCapBase: 113500,  // 기초일액 상한 (고용보험법 시행령 제68조, 근로시간과 무관하게 고정) → 60% = 68,100원
      rate: 0.6,
      minHourlyWage: 10320,  // 2026년 최저임금
      minRatio: 0.8,         // 최저임금의 80%
      standardHours: 8       // 1일 소정근로시간 기준 (하한은 이 시간까지 시간 비례)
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

    // 상한: 기초일액 상한 113,500원은 1일 소정근로시간과 무관하게 고정 → 60% = 68,100원
    // 하한: 최저임금 × 1일 소정근로시간 × 80% (8시간 초과분은 8시간으로 계산)
    //   예) 4시간 33,024원 · 5시간 41,280원 · 6시간 49,536원 · 7시간 57,792원 · 8시간 66,048원
    var baseCap = R.dailyCapBase;                                 // 113,500원 (고정)
    var cap = Math.floor(baseCap * R.rate);                       // 68,100원 (고정)
    var floorHours = Math.min(hours, R.standardHours);
    var floorMin = Math.floor(R.minHourlyWage * floorHours * R.minRatio); // 4시간 → 33,024 / 8시간 → 66,048

    var baseDailyWage = Math.min(dailyAvgWage, baseCap);
    var rawBenefit = Math.floor(baseDailyWage * R.rate);
    var dailyBenefit = rawBenefit;
    var appliedRule = "기본(평균임금의 60%)";
    if (rawBenefit >= cap) {
      dailyBenefit = cap;
      appliedRule = "상한액 적용";
    } else if (rawBenefit < floorMin) {
      dailyBenefit = floorMin;
      appliedRule = "하한액 적용";
    }

    var payDays = unemploymentDays(age, insuredMonths, disabled);
    var total = dailyBenefit * payDays;

    return {
      ruleLabel: R.label,
      dailyAvgWage: dailyAvgWage,
      baseDailyWage: baseDailyWage,
      baseCap: baseCap,
      rawBenefit: rawBenefit,
      cap: cap,
      floor: floorMin,
      floorHours: floorHours,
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

  /* ═════════════════════════ 7. 연말정산 예상 환급액 (2026년 귀속) ═════════════════════════ */

  var YEAREND_RULES = {
    "2026": {
      label: "2026년 귀속 (2027년 1~2월 정산)",
      basicPerPerson: 1500000,     // 인적공제 1명당 150만 원
      childCredit1: 250000,        // 자녀 1명 25만 원 (2026년 귀속: 9세 이상, 2017년생 제외)
      childCredit2: 550000,        // 자녀 2명 55만 원
      childCreditExtra: 400000,    // 3명 이상: 55만 원 + 1명당 40만 원
      pensionRateLow: 0.15,        // 총급여 5,500만 원 이하 15%
      pensionRateHigh: 0.12,       // 5,500만 원 초과 12%
      pensionIncomeThreshold: 55000000,
      pensionLimitSaving: 6000000, // 연금저축만 납입 시 한도 600만 원
      pensionLimitAll: 9000000,    // 연금저축 + IRP 합산 한도 900만 원
      medicalRate: 0.15,
      medicalThresholdRate: 0.03,  // 총급여 3% 초과분
      medicalLimit: 7000000,       // 부양가족 의료비 한도 700만 원
      rentRateLow: 0.17,           // 총급여 5,500만 원 이하 17%
      rentRateHigh: 0.15,          // 8,000만 원 이하 15%
      rentIncomeLimit: 80000000,
      rentLimit: 10000000,         // 연 1,000만 원 한도
      donationThreshold: 10000000,
      donationRateLow: 0.15,
      donationRateHigh: 0.30,
      standardCredit: 130000        // 표준세액공제 13만 원
    }
  };

  // 근로소득세액공제 (산출세액 기준, 총급여별 한도)
  function earnedIncomeTaxCredit(computedTax, gross) {
    if (computedTax <= 0) return 0;
    var credit = computedTax <= 1300000
      ? computedTax * 0.55
      : 715000 + (computedTax - 1300000) * 0.30;
    var limit =
      gross <= 33000000 ? 740000 :
      gross <= 70000000 ? 660000 :
      gross <= 120000000 ? 500000 : 200000;
    return Math.floor(Math.min(credit, limit));
  }

  // 연말정산 결정세액 계산 (특별공제 시나리오 vs 표준세액공제 시나리오 중 유리한 쪽)
  function yearendDetermine(gross, basic, pensionIns, specialIns, cardTotal, extra) {
    var R = YEAREND_RULES["2026"];
    var earnedDed = earnedIncomeDeduction(gross);
    var earnedIncome = Math.max(0, gross - earnedDed);
    var baseBefore = Math.max(0, earnedIncome - basic - pensionIns - cardTotal);

    // 시나리오 A — 특별소득공제(건강·장기요양·고용보험료) + 특별세액공제(의료비·기부금) + 월세세액공제
    var taxBaseA = Math.max(0, baseBefore - specialIns);
    var computedA = incomeTaxAmount(taxBaseA);
    var earnedCreditA = earnedIncomeTaxCredit(computedA, gross);
    var totalCreditA = earnedCreditA + extra.child + extra.pension + extra.medical + extra.rent + extra.donation;
    var determinedA = Math.max(0, computedA - totalCreditA);

    // 시나리오 B — 표준세액공제 13만 원 (특별소득공제·특별세액공제·월세 미적용)
    var taxBaseB = baseBefore;
    var computedB = incomeTaxAmount(taxBaseB);
    var earnedCreditB = earnedIncomeTaxCredit(computedB, gross);
    var totalCreditB = earnedCreditB + extra.child + extra.pension + R.standardCredit;
    var determinedB = Math.max(0, computedB - totalCreditB);

    var useStandard = determinedB < determinedA;
    var taxBase = useStandard ? taxBaseB : taxBaseA;
    var computedTax = useStandard ? computedB : computedA;
    var earnedCredit = useStandard ? earnedCreditB : earnedCreditA;
    var standardCredit = useStandard ? R.standardCredit : 0;
    var specialDeduction = useStandard ? 0 : specialIns;
    var medicalCredit = useStandard ? 0 : extra.medical;
    var rentCredit = useStandard ? 0 : extra.rent;
    var donationCredit = useStandard ? 0 : extra.donation;
    var determined = Math.min(determinedA, determinedB);

    return {
      earnedDed: earnedDed,
      earnedIncome: earnedIncome,
      baseBefore: baseBefore,
      taxBase: taxBase,
      computedTax: computedTax,
      earnedCredit: earnedCredit,
      childCredit: extra.child,
      pensionCredit: extra.pension,
      medicalCredit: medicalCredit,
      rentCredit: rentCredit,
      donationCredit: donationCredit,
      standardCredit: standardCredit,
      specialDeduction: specialDeduction,
      totalCredit: earnedCredit + extra.child + extra.pension + medicalCredit + rentCredit + donationCredit + standardCredit,
      determinedTax: determined,
      useStandard: useStandard,
      determinedA: determinedA,
      determinedB: determinedB
    };
  }

  function calcYearendRefund(opts) {
    opts = opts || {};
    var R = YEAREND_RULES["2026"];
    var gross = Math.max(0, num(opts.gross));
    var family = clamp(Math.round(num(opts.family) || 1), 1, 11);
    var children = clamp(Math.round(num(opts.children) || 0), 0, 6);
    var credit = Math.max(0, num(opts.credit));
    var debit = Math.max(0, num(opts.debit));
    var traditional = Math.max(0, num(opts.traditional));
    var transit = Math.max(0, num(opts.transit));
    var pension = Math.max(0, num(opts.pension));
    var pensionWithIrp = opts.pensionWithIrp !== false;
    var medical = Math.max(0, num(opts.medical));
    var rent = Math.max(0, num(opts.rent));
    var rentEligible = opts.rentEligible !== false;
    var donation = Math.max(0, num(opts.donation));
    var paidInput = Math.max(0, num(opts.paidIncomeTax));

    // 4대보험료 (근로자 부담) — 급여만으로 자동 추정
    var sal = calcSalary({ annualGross: gross, family: family, meal: false, year: "2026" });
    var pensionIns = sal.monthly.pension * 12; // 국민연금 = 연금보험료 공제 (표준세액공제와 중복 가능)
    var specialIns = (sal.monthly.health + sal.monthly.ltc + sal.monthly.employment) * 12; // 특별소득공제

    // 신용카드 등 소득공제 (2026년 사용분)
    var card = calcCardDeduction({
      gross: gross, credit: credit, debit: debit, traditional: traditional, transit: transit,
      culture: 0, children: children, ruleYear: "2026"
    });

    var basic = R.basicPerPerson * family;

    // 자녀세액공제
    var childCredit = 0;
    if (children === 1) childCredit = R.childCredit1;
    else if (children === 2) childCredit = R.childCredit2;
    else if (children >= 3) childCredit = R.childCredit2 + R.childCreditExtra * (children - 2);

    // 연금계좌 세액공제
    var pensionLimit = pensionWithIrp ? R.pensionLimitAll : R.pensionLimitSaving;
    var pensionBase = Math.min(pension, pensionLimit);
    var pensionRate = gross <= R.pensionIncomeThreshold ? R.pensionRateLow : R.pensionRateHigh;
    var pensionCredit = Math.floor(pensionBase * pensionRate);

    // 의료비 세액공제 (총급여 3% 초과분, 부양가족 한도 700만 원)
    var medicalExcess = Math.max(0, medical - gross * R.medicalThresholdRate);
    var medicalBase = Math.min(medicalExcess, R.medicalLimit);
    var medicalCredit = Math.floor(medicalBase * R.medicalRate);

    // 월세 세액공제
    var rentBase = (rentEligible && gross <= R.rentIncomeLimit) ? Math.min(rent, R.rentLimit) : 0;
    var rentRate = gross <= R.pensionIncomeThreshold ? R.rentRateLow : R.rentRateHigh;
    var rentCredit = Math.floor(rentBase * rentRate);

    // 기부금 세액공제 (1천만 원 이하 15%, 초과분 30%)
    var donationCredit = Math.floor(
      Math.min(donation, R.donationThreshold) * R.donationRateLow +
      Math.max(0, donation - R.donationThreshold) * R.donationRateHigh
    );

    var extra = { child: childCredit, pension: pensionCredit, medical: medicalCredit, rent: rentCredit, donation: donationCredit };
    var res = yearendDetermine(gross, basic, pensionIns, specialIns, card.total, extra);

    // 기납부세액 자동 추정 — 급여만 기준(기본공제·4대보험·근로소득세액공제만 반영, 카드·자녀·연금 등 없음)
    var baseExtra = { child: 0, pension: 0, medical: 0, rent: 0, donation: 0 };
    var baseline = yearendDetermine(gross, basic, pensionIns, specialIns, 0, baseExtra);

    var autoPaid = !(paidInput > 0);
    var paidIncomeTax = autoPaid ? baseline.determinedTax : Math.round(paidInput);
    var paidLocalTax = floor10(paidIncomeTax * 0.1);
    var totalPaid = paidIncomeTax + paidLocalTax;

    var localTax = floor10(res.determinedTax * 0.1);
    var totalDetermined = res.determinedTax + localTax;
    var diff = totalPaid - totalDetermined;

    return {
      valid: gross > 0,
      gross: gross,
      family: family,
      children: children,
      basicDeduction: basic,
      earnedDeduction: res.earnedDed,
      earnedIncome: res.earnedIncome,
      pensionInsurance: pensionIns,
      specialInsurance: specialIns,
      cardDeduction: card.total,
      cardThreshold: card.threshold,
      cardEligible: card.eligible,
      pensionBase: pensionBase,
      pensionRate: pensionRate,
      pensionCredit: res.pensionCredit,
      childCredit: res.childCredit,
      medicalCredit: res.medicalCredit,
      medicalBase: medicalBase,
      rentCredit: res.rentCredit,
      rentBase: rentBase,
      donationCredit: res.donationCredit,
      earnedCredit: res.earnedCredit,
      standardCredit: res.standardCredit,
      specialDeduction: res.specialDeduction,
      totalCredit: res.totalCredit,
      taxableBase: res.taxBase,
      computedTax: res.computedTax,
      determinedTax: res.determinedTax,
      localTax: localTax,
      totalDetermined: totalDetermined,
      useStandard: res.useStandard,
      marginalRate: marginalRate(res.taxBase),
      effectiveRate: gross > 0 ? totalDetermined / gross : 0,
      autoPaid: autoPaid,
      paidIncomeTax: paidIncomeTax,
      paidLocalTax: paidLocalTax,
      totalPaid: totalPaid,
      diff: diff,
      refund: diff > 0 ? diff : 0,
      extraPayment: diff < 0 ? -diff : 0
    };
  }

  /* ═════════════════════════ 8. 주휴수당 ═════════════════════════ */

  var WEEKLY_RULES = {
    "2026": { label: "2026년", minWage: 10320 },
    "2027": { label: "2027년", minWage: 10700 }
  };

  function calcWeeklyAllowance(opts) {
    opts = opts || {};
    var wage = Math.max(0, num(opts.hourlyWage));
    var weeklyHoursInput = Math.max(0, num(opts.weeklyHours));
    var attended = opts.attended !== false;
    var weekWeeks = 365 / 7 / 12; // 월 평균 주 수 4.3452…

    // 주 40시간을 넘는 소정근로시간은 주휴 계산에서 40시간 상한 (초과분은 연장근로)
    var weeklyHours = Math.min(weeklyHoursInput, 40);
    var over40 = Math.max(0, weeklyHoursInput - 40);
    var meets15 = weeklyHoursInput >= 15;
    var eligible = meets15 && attended && wage > 0 && weeklyHoursInput > 0;

    var holidayHours = eligible ? (weeklyHours / 40) * 8 : 0;
    var weeklyAllowance = Math.round(holidayHours * wage);
    var weeklyWorkPay = Math.round(weeklyHoursInput * wage);
    var weeklyPay = weeklyWorkPay + weeklyAllowance;
    var monthlyAllowance = Math.round(weeklyAllowance * weekWeeks);
    var monthlyPay = Math.round(weeklyPay * weekWeeks);
    var effectiveHourly = weeklyHoursInput > 0 ? weeklyPay / weeklyHoursInput : 0;
    var monthlyHours = (weeklyHoursInput + holidayHours) * weekWeeks;

    return {
      hourlyWage: wage,
      weeklyHoursInput: weeklyHoursInput,
      weeklyHours: weeklyHours,
      over40: over40,
      attended: attended,
      meets15: meets15,
      eligible: eligible,
      holidayHours: holidayHours,
      weeklyAllowance: weeklyAllowance,
      weeklyWorkPay: weeklyWorkPay,
      weeklyPay: weeklyPay,
      monthlyAllowance: monthlyAllowance,
      monthlyPay: monthlyPay,
      effectiveHourly: effectiveHourly,
      monthlyHours: monthlyHours,
      belowMinWage: wage > 0 && wage < WEEKLY_RULES["2026"].minWage
    };
  }

  /* ═════════════════════════ 9. 예적금 이자 ═════════════════════════ */

  function calcSavings(opts) {
    opts = opts || {};
    var product = opts.product === "installment" ? "installment" : "deposit";
    var amount = Math.max(0, num(opts.amount)); // 예금: 원금, 적금: 월 납입액
    var annualRate = Math.max(0, num(opts.annualRate));
    var months = clamp(Math.round(num(opts.months) || 12), 1, 600);
    var compound = !!opts.compound;
    var taxType = opts.taxType === "exempt" ? "exempt" : "general";
    var r = annualRate / 100;

    function interestFor(taxTypeKey) {
      var principal, grossInterest;
      if (product === "deposit") {
        principal = amount;
        if (compound) grossInterest = amount * (Math.pow(1 + r, months / 12) - 1);
        else grossInterest = amount * r * (months / 12);
      } else {
        principal = amount * months;
        if (compound) {
          // 월복리 (매월 초 납입 가정)
          var i = r / 12;
          var fv = i === 0 ? amount * months : amount * ((Math.pow(1 + i, months) - 1) / i) * (1 + i);
          grossInterest = fv - principal;
        } else {
          // 단리: 첫 회차가 months개월, 마지막 회차가 1개월 이자
          grossInterest = amount * r * ((months * (months + 1)) / 2) / 12;
        }
      }
      grossInterest = Math.max(0, Math.round(grossInterest));
      var incomeTax = 0, localTax = 0, tax = 0;
      if (taxTypeKey === "general") {
        incomeTax = floor10(grossInterest * 0.14);
        localTax = floor10(incomeTax * 0.1);
        tax = incomeTax + localTax;
      }
      var netInterest = grossInterest - tax;
      return {
        principal: principal,
        grossInterest: grossInterest,
        incomeTax: incomeTax,
        localTax: localTax,
        tax: tax,
        netInterest: netInterest,
        maturity: principal + netInterest
      };
    }

    var chosen = interestFor(taxType);
    var general = interestFor("general");
    var exempt = interestFor("exempt");

    return {
      product: product,
      amount: amount,
      annualRate: annualRate,
      months: months,
      compound: compound,
      taxType: taxType,
      principal: chosen.principal,
      grossInterest: chosen.grossInterest,
      incomeTax: chosen.incomeTax,
      localTax: chosen.localTax,
      tax: chosen.tax,
      netInterest: chosen.netInterest,
      maturity: chosen.maturity,
      returnRate: chosen.principal > 0 ? chosen.grossInterest / chosen.principal : 0,
      netReturnRate: chosen.principal > 0 ? chosen.netInterest / chosen.principal : 0,
      annualizedNetRate: chosen.principal > 0 && months > 0 ? (chosen.netInterest / chosen.principal) * (12 / months) : 0,
      general: general,
      exempt: exempt
    };
  }

  /* ═════════════════════════ 10. 부가세 (VAT) ═════════════════════════ */

  function applyRounding(v, mode) {
    if (mode === "round") return Math.round(v);
    if (mode === "ceil") return Math.ceil(v - 1e-9);
    return Math.floor(v + 1e-9);
  }

  function calcVat(opts) {
    opts = opts || {};
    var mode = opts.mode === "total" ? "total" : "supply";
    var rounding = opts.rounding === "round" ? "round" : opts.rounding === "ceil" ? "ceil" : "floor";
    var amount = Math.max(0, Math.round(num(opts.amount)));
    var supply, vat, total;
    if (mode === "supply") {
      supply = amount;
      vat = applyRounding(supply * 0.1, rounding);
      total = supply + vat;
    } else {
      total = amount;
      supply = applyRounding(total / 1.1, rounding);
      vat = total - supply;
    }
    return {
      mode: mode,
      rounding: rounding,
      rate: 0.1,
      amount: amount,
      supply: supply,
      vat: vat,
      total: total
    };
  }

  return {
    // 규칙/상수 (페이지 안내문에서도 사용)
    SALARY_RULES: SALARY_RULES,
    UNEMPLOYMENT_RULES: UNEMPLOYMENT_RULES,
    TAX_BRACKETS: TAX_BRACKETS,
    YEAREND_RULES: YEAREND_RULES,
    WEEKLY_RULES: WEEKLY_RULES,
    // 계산 함수
    calcSalary: calcSalary,
    calcUnemployment: calcUnemployment,
    unemploymentDays: unemploymentDays,
    calcCardDeduction: calcCardDeduction,
    calcLoan: calcLoan,
    buildLoanSchedule: buildLoanSchedule,
    calcHousingScore: calcHousingScore,
    calcSeverance: calcSeverance,
    calcYearendRefund: calcYearendRefund,
    calcWeeklyAllowance: calcWeeklyAllowance,
    calcSavings: calcSavings,
    calcVat: calcVat,
    // 유틸
    helpers: {
      earnedIncomeDeduction: earnedIncomeDeduction,
      incomeTaxAmount: incomeTaxAmount,
      marginalRate: marginalRate,
      earnedIncomeTaxCredit: earnedIncomeTaxCredit,
      parseDateLocal: parseDateLocal,
      floor10: floor10
    }
  };
});
