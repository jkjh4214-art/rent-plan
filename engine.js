/* ==========================================================================
   월세플랜 RentPlan — 계산 엔진 (engine.js)
   대상: 2026년 귀속(2026.1.1.~12.31. 지급분) 월세 세액공제 vs 현금영수증 소득공제
         + 2027년 지급분 확대 기준 미리 비교(개정안)
   근거 법령:
     · 조세특례제한법 제95조의2(월세액에 대한 세액공제) [법률 제21223호, 2026.1.1. 시행]
     · 조세특례제한법 시행령 제95조(월세 세액공제) [대통령령 제36902호, 2026.12.3. 시행]
     · 조세특례제한법 제126조의2(신용카드 등 사용금액에 대한 소득공제)
     · 소득세법 제55조 기본세율, 지방세법 제103조의13(개인지방소득세 10%)
     · 조세특례제한법 일부개정법률안(대안, 의안 2223419) 제95조의2·제122조의3·부칙 제55조
       — 2026.12.2. 국회 본회의 의결(원안가결), 2026.12.11. 정부이송,
         2026.12.15. 국무회의 공포안 의결(시행령 확인 중)
   확인일: 2026-12-14 (2026년 귀속분) / 2026-12-15 (2027년 개정안 교차 확인) / 2026-12-19 (공포안 반영)
   의존성 없음. 브라우저(window.RentPlan)와 Node(module.exports) 모두 동작.
   ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.RentPlan = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ------------------------------------------------------------------------
     RULES — 2026년 귀속 확정 기준
     ------------------------------------------------------------------------ */
  var RULES = {
    version: '2026.12',
    asOf: '2026-12-14',
    basis: '2026년 귀속(2026.1.1.~12.31. 지급한 월세) · 2027년 1~2월 연말정산 적용',
    lawName: '조세특례제한법 제95조의2',

    // ① 소득 요건
    grossCap: 80000000,            // 총급여 8,000만원 이하
    totalIncomeCap: 70000000,      // 종합소득금액 7,000만원 이하
    rateBreakGross: 55000000,      // 5,500만원 이하 → 17%
    rateBreakIncome: 45000000,     // 종합소득금액 4,500만원 이하 → 17%
    rateLow: 0.17,                 // 총급여 5,500만 이하 (종합소득 4,500만 이하)
    rateHigh: 0.15,                // 총급여 5,500만 초과 ~ 8,000만 이하

    // ② 공제 한도 (2026년 귀속) — 세대주·배우자 합산 1,000만원
    rentCap: 10000000,
    // 2027.1.1. 이후 지급분부터 1,400만원 (2026.12.2. 국회 의결, 12-15 공포안)
    rentCapNextYear: 14000000,

    /* 2027년 지급분부터 적용되는 개정 기준 (공포(12-15 공포안)·시행령 확인 중)
       · 조특법 개정안(의안 2223419) 제95조의2 제1항: 공제대상 월세 한도 1,000만 → 1,400만원
         (같은 조 제2항 배우자 합산 한도도 1,400만원으로 함께 개정)
       · 같은 항 제2호: 대통령령으로 정하는 청년인 근로자가 2027.1.1.~2029.12.31. 지급한 월세액은
         총급여 구간과 관계없이 100분의 17 (청년 나이 기준은 시행령 위임 — 정부 설명 15~34세)
       · 부칙 제55조: 시행 전(2026.12.31. 이전) 지급분 한도는 종전 규정(1,000만원)에 따름 */
    next: {
      year: 2027,
      appliesFrom: '2027-01-01',
      youthUntil: '2029-12-31',
      rentCap: 14000000,
      youthRate: 0.17,
      youthAgeFrom: 15,
      youthAgeTo: 34,
      status: 'passed_unpromulgated',
      statusLabel: '공포(12-15 공포안)·시행령 확인 중',
      asOf: '2026-12-15',
      source: '조특법 개정안(의안 2223419) 제95조의2·부칙 제55조 / 재정경제부 2026-12-03 보도참고',
      billNo: '2223419'
    },

    // ③ 대상 주택 (조특령 제95조 제2항)
    areaGeneral: 85,               // 국민주택규모 — 수도권 및 도시지역 85㎡
    areaRural: 100,                // 수도권 외 도시지역이 아닌 읍·면 지역 100㎡
    areaMultiChild: 100,           // 기본공제대상 자녀·손자녀 3명 이상 — 지역 무관 100㎡
    multiChildFrom: 3,
    priceCap: 400000000,           // 기준시가 4억원 이하

    localRate: 0.10,               // 개인지방소득세 = 소득세액의 10%

    // ④ 현금영수증 소득공제 (조특법 제126조의2) — 2026년 귀속
    cash: {
      threshold: 0.25,             // 총급여의 25% (최저사용금액)
      creditRate: 0.15,            // 신용카드
      debitRate: 0.30,             // 체크·직불카드, 현금영수증
      marketRate: 0.40,            // 전통시장
      transitRate: 0.40,           // 대중교통
      grossBreak: 70000000,        // 7,000만원 이하 / 초과
      baseLimit: {
        low: { 0: 3000000, 1: 3500000, 2: 4000000 },
        high: { 0: 2500000, 1: 2750000, 2: 3000000 }
      },
      extraCap: { low: 3000000, high: 2000000 }
    },

    // 소득세법 제55조 기본세율 (2026년 귀속)
    brackets: [
      { upTo: 14000000, rate: 0.06, progressive: 0, label: '6.6%', desc: '과세표준 1,400만원 이하' },
      { upTo: 50000000, rate: 0.15, progressive: 1260000, label: '16.5%', desc: '1,400만원 초과 ~ 5,000만원 이하' },
      { upTo: 88000000, rate: 0.24, progressive: 5760000, label: '26.4%', desc: '5,000만원 초과 ~ 8,800만원 이하' },
      { upTo: 150000000, rate: 0.35, progressive: 15440000, label: '38.5%', desc: '8,800만원 초과 ~ 1억5,000만원 이하' },
      { upTo: 300000000, rate: 0.38, progressive: 19940000, label: '41.8%', desc: '1억5,000만원 초과 ~ 3억원 이하' },
      { upTo: 500000000, rate: 0.40, progressive: 25940000, label: '44%', desc: '3억원 초과 ~ 5억원 이하' },
      { upTo: 1000000000, rate: 0.42, progressive: 35940000, label: '46.2%', desc: '5억원 초과 ~ 10억원 이하' },
      { upTo: Infinity, rate: 0.45, progressive: 65940000, label: '49.5%', desc: '10억원 초과' }
    ]
  };

  /* ------------------------------------------------------------------------
     유틸
     ------------------------------------------------------------------------ */
  function num(v) {
    var n = Number(v);
    if (!isFinite(n) || n < 0) return 0;
    return Math.round(n);
  }

  function bool(v) {
    return v === true || v === 'true' || v === 1 || v === '1' || v === 'on' || v === 'y';
  }

  function comma(n) {
    var s = String(Math.round(Number(n) || 0));
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function fmtWon(n) {
    return comma(n) + '원';
  }

  /** 12345000 → "1,234.5만원" (1만원 미만은 원 단위) */
  function fmtMan(n) {
    var v = Number(n) || 0;
    if (Math.abs(v) < 10000) return fmtWon(v);
    var man = Math.round(v / 1000) / 10;
    var s = man.toFixed(1);
    var p = s.split('.');
    var ip = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (p[1] === '0' ? ip : ip + '.' + p[1]) + '만원';
  }

  function fmtPct(r, digits) {
    var d = typeof digits === 'number' ? digits : 1;
    var v = (Number(r) || 0) * 100;
    var s = v.toFixed(d);
    if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s + '%';
  }

  function tier(children) {
    var c = num(children);
    if (c >= 2) return 2;
    if (c === 1) return 1;
    return 0;
  }

  /* ------------------------------------------------------------------------
     주택 규모 기준
     ------------------------------------------------------------------------ */
  function areaLimit(children, region) {
    var c = num(children);
    if (c >= RULES.multiChildFrom) return RULES.areaMultiChild;
    return region === 'rural' ? RULES.areaRural : RULES.areaGeneral;
  }

  /** 공제 대상 월세액 — 한도까지만 (한도 초과분은 현금영수증 소득공제로 넘길 수 있음) */
  function rentBase(rent, cap) {
    var c = typeof cap === 'number' ? cap : RULES.rentCap;
    return Math.max(0, Math.min(num(rent), c));
  }

  /** 공제율 — 자격이 없으면 0 */
  function creditRate(gross, totalIncome, eligible) {
    if (!eligible) return 0;
    var g = num(gross);
    var ti = num(totalIncome);
    if (g <= RULES.rateBreakGross && ti <= RULES.rateBreakIncome) return RULES.rateLow;
    return RULES.rateHigh;
  }

  /** 공제율 표기 */
  function rateLabelOf(r) {
    if (r === RULES.rateLow) return '17%';
    if (r === RULES.rateHigh) return '15%';
    if (r === RULES.next.youthRate) return '17%';
    return '—';
  }

  /**
   * 2027년 지급분 공제율 — 청년이면 총급여 구간과 관계없이 17%(개정안 제95조의2 제1항 제2호).
   * 청년이 아니면 2026년과 같은 15%·17% 구분이 그대로 이어진다.
   */
  function creditRateNext(gross, totalIncome, eligible, youth) {
    if (!eligible) return 0;
    if (youth) return RULES.next.youthRate;
    return creditRate(gross, totalIncome, true);
  }

  /* ------------------------------------------------------------------------
     요건 판정
     input: {
       gross, totalIncome, rentAnnual, children,
       homeless (무주택), status ('owner'|'member'), ownerHousingDeduction (세대주가 주택관련 공제를 받는지),
       area (전용면적 ㎡), region ('metro'|'rural'), price (기준시가 원),
       movedIn (전입신고), contract ('self'|'dependent'|'none')
     }
     ------------------------------------------------------------------------ */
  function eligibility(input) {
    input = input || {};
    var gross = num(input.gross);
    var totalIncome = num(input.totalIncome);
    var children = num(input.children);
    var region = input.region === 'rural' ? 'rural' : 'metro';
    var area = Math.round(Number(input.area) || 0);
    var price = num(input.price);
    var status = input.status === 'member' ? 'member' : 'owner';
    var contract = input.contract === 'none' ? 'none' : (input.contract === 'dependent' ? 'dependent' : 'self');
    var homeless = bool(input.homeless);
    var movedIn = bool(input.movedIn);
    var ownerDed = bool(input.ownerHousingDeduction);
    var lim = areaLimit(children, region);

    var checks = [];
    function push(key, label, ok, detail, required) {
      checks.push({
        key: key,
        label: label,
        ok: !!ok,
        detail: detail || '',
        required: required === false ? false : true
      });
    }

    push(
      'gross', '총급여 8,000만원 이하',
      gross > 0 && gross <= RULES.grossCap,
      gross > 0 ? fmtMan(gross) + (gross <= RULES.grossCap ? ' — 요건 충족' : ' — 8,000만원 초과') : '총급여를 입력하세요'
    );

    push(
      'income', '종합소득금액 7,000만원 이하',
      totalIncome <= RULES.totalIncomeCap,
      totalIncome <= RULES.totalIncomeCap
        ? (totalIncome === 0 ? '근로소득만 있으면 0원으로 둡니다' : fmtMan(totalIncome) + ' — 요건 충족')
        : fmtMan(totalIncome) + ' — 7,000만원 초과'
    );

    push(
      'homeless', '과세연도 종료일(12/31) 현재 무주택 세대',
      homeless,
      homeless ? '무주택 세대' : '12월 31일에 주택이 있으면 세액공제 대상이 아닙니다'
    );

    if (status === 'owner') {
      push('status', '무주택 세대의 세대주', true, '세대주 본인');
    } else {
      push(
        'status', '세대원 (세대주가 주택 관련 공제를 받지 않는 경우)',
        !ownerDed,
        ownerDed
          ? '세대주가 월세·주택청약·주택임차차입금 공제를 받으면 세대원은 받을 수 없습니다'
          : '세대주가 주택 관련 공제를 받지 않아 세대원도 가능'
      );
    }

    var areaOk = area > 0 && area <= lim;
    var priceOk = price > 0 && price <= RULES.priceCap;
    push(
      'house', '임차주택 ' + lim + '㎡ 이하 또는 기준시가 4억원 이하',
      areaOk || priceOk,
      (areaOk || priceOk)
        ? (areaOk ? '전용 ' + area + '㎡ (기준 ' + lim + '㎡ 이하)' : '기준시가 ' + fmtMan(price) + ' (4억원 이하)')
        : (area === 0 && price === 0
            ? '전용면적 또는 기준시가 중 하나를 입력하세요'
            : (area > 0 ? '전용 ' + area + '㎡ (기준 ' + lim + '㎡ 초과)' : '기준시가 ' + fmtMan(price) + ' (4억원 초과)') +
              ' — 기준시가 4억원 이하면 가능')
    );

    push(
      'movedIn', '전입신고 — 등본 주소 = 임대차계약서 주소',
      movedIn,
      movedIn ? '주소 일치' : '전입신고를 하지 않았으면 요건을 못 채웁니다'
    );

    push(
      'contract', '본인 또는 기본공제대상자 명의 계약',
      contract !== 'none',
      contract === 'self' ? '본인 명의' : (contract === 'dependent' ? '기본공제대상자 명의' : '계약 명의가 본인·기본공제대상자가 아님')
    );

    var required = checks.filter(function (c) { return c.required; });
    var failed = required.filter(function (c) { return !c.ok; });
    var eligible = failed.length === 0;
    var rate = creditRate(gross, totalIncome, eligible);

    return {
      eligible: eligible,
      rate: rate,
      rateLabel: rate === RULES.rateLow ? '17%' : (rate === RULES.rateHigh ? '15%' : '—'),
      checks: checks,
      failed: failed.map(function (c) { return c.key; }),
      areaLimit: lim,
      region: region,
      children: children,
      status: status
    };
  }

  /* ------------------------------------------------------------------------
     세금 — 과세표준·한계세율·산출세액
     ------------------------------------------------------------------------ */
  function bracketOf(taxable) {
    var t = Number(taxable) || 0;
    for (var i = 0; i < RULES.brackets.length; i++) {
      if (t <= RULES.brackets[i].upTo) return RULES.brackets[i];
    }
    return RULES.brackets[RULES.brackets.length - 1];
  }

  /** 산출세액(소득세) = 과세표준 × 세율 − 누진공제 */
  function bracketTax(taxable) {
    var t = Math.max(0, Number(taxable) || 0);
    if (t === 0) return 0;
    var b = bracketOf(t);
    return Math.max(0, Math.round(t * b.rate - b.progressive));
  }

  /**
   * 총급여로 과세표준·한계세율을 추정한다. (근로소득공제·기본공제·사회보험료만 반영)
   * 실제 과세표준은 연금계좌·주택자금·기부금 등 다른 공제에 따라 달라진다.
   */
  function estimateTax(gross, children) {
    var g = num(gross);
    if (g <= 0) {
      return { taxable: 0, rate: RULES.brackets[0].rate, bracket: RULES.brackets[0], tax: 0, estimated: true };
    }
    var labor;
    if (g <= 5000000) labor = g * 0.7;
    else if (g <= 15000000) labor = 3500000 + (g - 5000000) * 0.4;
    else if (g <= 45000000) labor = 7500000 + (g - 15000000) * 0.15;
    else if (g <= 100000000) labor = 12000000 + (g - 45000000) * 0.05;
    else labor = 14750000 + (g - 100000000) * 0.02;
    if (labor > 20000000) labor = 20000000;

    var dep = 1 + tier(children);
    if (dep > 3) dep = 3;
    var basicDeduction = 1500000 * dep;
    var insurance = g * (0.045 + 0.03545 + 0.004591);   // 국민연금·건강보험·장기요양 근로자 부담

    var taxable = g - labor - basicDeduction - insurance;
    if (taxable < 0) taxable = 0;
    taxable = Math.round(taxable);

    var b = bracketOf(taxable);
    return {
      taxable: taxable,
      rate: b.rate,
      bracket: b,
      tax: bracketTax(taxable),
      estimated: true
    };
  }

  function taxInfo(input) {
    var taxable = num(input.taxable);
    if (taxable > 0) {
      var b = bracketOf(taxable);
      return {
        taxable: taxable,
        rate: b.rate,
        bracket: b,
        tax: bracketTax(taxable),
        estimated: false
      };
    }
    return estimateTax(input.gross, input.children);
  }

  /** 세금 1원 감소의 지방소득세 포함 실질 효과 */
  function withLocal(amount) {
    var a = Math.max(0, Math.round(Number(amount) || 0));
    var local = Math.round(a * RULES.localRate);
    return { incomeTax: a, localTax: local, total: a + local };
  }

  /* ------------------------------------------------------------------------
     현금영수증 소득공제 (신용카드 등 사용금액 소득공제)
     input: { gross, children, credit, debit, market, transit }
       · debit = 체크·직불카드 + 현금영수증 사용액 (월세 제외)
     ------------------------------------------------------------------------ */
  function cashDeduction(input) {
    input = input || {};
    var gross = num(input.gross);
    var children = num(input.children);
    var credit = num(input.credit);
    var debit = num(input.debit);
    var market = num(input.market);
    var transit = num(input.transit);

    var low = gross <= RULES.cash.grossBreak;
    var t = tier(children);
    var baseLimit = (low ? RULES.cash.baseLimit.low : RULES.cash.baseLimit.high)[t];
    var extraCap = low ? RULES.cash.extraCap.low : RULES.cash.extraCap.high;

    var threshold = Math.round(gross * RULES.cash.threshold);
    var total = credit + debit + market + transit;

    var absorbedCredit = Math.min(credit, threshold);
    var absorbedDebit = Math.min(debit, Math.max(0, threshold - absorbedCredit));
    var absorbedRest = Math.min(market + transit, Math.max(0, threshold - absorbedCredit - absorbedDebit));

    var creditAbove = Math.max(0, credit - absorbedCredit);
    var debitAbove = Math.max(0, debit - absorbedDebit);
    var restSum = market + transit;
    var marketAbove = restSum > 0 ? Math.max(0, market - absorbedRest * (market / restSum)) : 0;
    var transitAbove = restSum > 0 ? Math.max(0, transit - absorbedRest * (transit / restSum)) : 0;

    var raw = 0;
    if (total > threshold) {
      raw =
        creditAbove * RULES.cash.creditRate +
        debitAbove * RULES.cash.debitRate +
        (marketAbove + transitAbove) * RULES.cash.marketRate;
    }

    var baseApplied = Math.min(raw, baseLimit);
    var excess = Math.max(0, raw - baseApplied);
    var extraPool = market * RULES.cash.marketRate + transit * RULES.cash.transitRate;
    var extraApplied = Math.min(Math.min(excess, extraPool), extraCap);

    return {
      gross: gross,
      threshold: threshold,
      total: total,
      gap: Math.max(0, threshold - total),
      thresholdMet: total > threshold,
      baseLimit: baseLimit,
      extraCap: extraCap,
      rawDeduction: Math.round(raw),
      baseApplied: Math.round(baseApplied),
      extraApplied: Math.round(extraApplied),
      deduction: Math.round(baseApplied + extraApplied)
    };
  }

  /* ------------------------------------------------------------------------
     두 제도 비교
     ------------------------------------------------------------------------ */
  function compare(input) {
    input = input || {};
    var gross = num(input.gross);
    if (gross <= 0) {
      return { ok: false, reason: 'gross', message: '총급여를 1만원 이상 입력해 주세요.' };
    }

    var rent = num(input.rentAnnual);
    var children = num(input.children);
    var tax = taxInfo(input);
    var el = eligibility(input);
    var rate = el.rate;
    var base = rentBase(rent, RULES.rentCap);
    var excess = Math.max(0, rent - base);

    // ── A. 월세 세액공제 ────────────────────────────────────────────────
    var creditRaw = Math.round(base * rate);
    var creditApplied = Math.min(creditRaw, tax.tax);          // 산출세액 한도
    var creditLocalTax = Math.round(creditApplied * RULES.localRate);
    var creditEffective = creditApplied + creditLocalTax;

    // ── B. 현금영수증 소득공제 ─────────────────────────────────────────
    var cashBase = {
      gross: gross,
      children: children,
      credit: num(input.cashCredit),
      debit: num(input.cashDebit),
      market: num(input.cashMarket),
      transit: num(input.cashTransit)
    };
    var before = cashDeduction(cashBase);
    var after = cashDeduction({
      gross: gross,
      children: children,
      credit: cashBase.credit,
      debit: cashBase.debit + rent,
      market: cashBase.market,
      transit: cashBase.transit
    });
    var cashDelta = Math.max(0, after.deduction - before.deduction);
    var cashTax = Math.round(cashDelta * tax.rate);
    var cashEffective = withLocal(cashTax);

    // ── A + 한도 초과분을 현금영수증으로 ────────────────────────────────
    var excessDelta = 0;
    if (excess > 0) {
      var excessAfter = cashDeduction({
        gross: gross,
        children: children,
        credit: cashBase.credit,
        debit: cashBase.debit + excess,
        market: cashBase.market,
        transit: cashBase.transit
      });
      excessDelta = Math.max(0, excessAfter.deduction - before.deduction);
    }
    var excessTax = Math.round(excessDelta * tax.rate);
    var excessEffective = withLocal(excessTax);

    var creditOptionEffective = creditEffective + excessEffective.total;

    // ── C. 2027년 지급분 확대 기준 (개정안 — 공포(12-15 공포안)·시행령 확인 중) ─────────
    var youth = bool(input.youth);
    var nextRate = creditRateNext(gross, input.totalIncome, el.eligible, youth);
    var nextBase = rentBase(rent, RULES.next.rentCap);
    var nextExcess = Math.max(0, rent - nextBase);
    var nextRaw = Math.round(nextBase * nextRate);
    var nextApplied = Math.min(nextRaw, tax.tax);   // 산출세액 한도
    var nextLocal = Math.round(nextApplied * RULES.localRate);
    var nextEffective = nextApplied + nextLocal;
    var nextYear = {
      year: RULES.next.year,
      appliesFrom: RULES.next.appliesFrom,
      youthUntil: RULES.next.youthUntil,
      rentCap: RULES.next.rentCap,
      status: RULES.next.status,
      statusLabel: RULES.next.statusLabel,
      source: RULES.next.source,
      youth: youth,
      base: nextBase,
      excess: nextExcess,
      rate: nextRate,
      rateLabel: rateLabelOf(nextRate),
      raw: nextRaw,
      applied: nextApplied,
      localTax: nextLocal,
      effective: nextEffective,
      capped: nextRaw > nextApplied,
      baseGain: Math.max(0, nextBase - base),
      rateGain: nextRate - rate,
      diff: nextEffective - creditEffective,
      spouse: null
    };

    // ── 판정 ───────────────────────────────────────────────────────────
    var better = 'none';
    var diff = 0;
    if (el.eligible && creditOptionEffective > 0) {
      if (creditOptionEffective >= cashEffective.total) {
        better = 'credit';
        diff = creditOptionEffective - cashEffective.total;
      } else {
        better = 'cash';
        diff = cashEffective.total - creditOptionEffective;
      }
    } else if (cashEffective.total > 0) {
      better = 'cash';
      diff = cashEffective.total;
    }

    var notes = [];
    if (!el.eligible) {
      notes.push('월세 세액공제 요건을 모두 채우지 못했습니다. 이 경우 현금영수증(주택임차료 신고) 소득공제를 검토하세요.');
    }
    if (el.eligible && rate === RULES.rateHigh) {
      notes.push('총급여가 5,500만원을 넘어 공제율 15%가 적용됩니다(5,500만원 이하면 17%).');
    }
    if (excess > 0) {
      notes.push('월세가 연 1,000만원을 넘습니다. 한도 초과분 ' + fmtMan(excess) + '은 세액공제 대상이 아니어서 현금영수증 소득공제로 넘길 수 있습니다.');
    }
    if (creditRaw > creditApplied) {
      notes.push('산출세액(' + fmtWon(tax.tax) + ')이 세액공제액보다 작아 공제가 산출세액까지만 반영됩니다.');
    }
    if (cashDelta === 0 && after.gap > 0) {
      notes.push('현금영수증으로 돌려도 카드 사용액이 총급여 25% 문턱(' + fmtMan(before.threshold) + ')을 넘지 못해 소득공제가 늘지 않습니다.');
    }
    if (before.baseApplied >= before.baseLimit) {
      notes.push('카드 소득공제가 이미 기본한도(' + fmtMan(before.baseLimit) + ')에 닿아, 월세를 현금영수증으로 돌려도 공제가 늘지 않습니다.');
    }

    // ── 배우자(주말부부) 추가공제 ──────────────────────────────────────
    var spouse = null;
    if (bool(input.spouseEnabled)) {
      var sGross = num(input.spouseGross);
      var sRent = num(input.spouseRent);
      var sRate = 0;
      var sEligible = sGross > 0 && sGross <= RULES.grossCap &&
        bool(input.spouseOtherCity) && bool(input.spouseCohabitantsHomeless) && bool(input.spouseHouseOk);
      if (sEligible) {
        sRate = creditRate(sGross, 0, true);
        if (sGross > RULES.grossCap) sRate = 0;
      }
      var sBase = Math.max(0, Math.min(sRent, Math.max(0, RULES.rentCap - base)));
      var sCredit = Math.round(sBase * sRate);
      spouse = {
        enabled: true,
        gross: sGross,
        rent: sRent,
        eligible: sEligible,
        rate: sRate,
        rateLabel: sRate === RULES.rateLow ? '17%' : (sRate === RULES.rateHigh ? '15%' : '—'),
        base: sBase,
        credit: sCredit,
        otherCity: bool(input.spouseOtherCity),
        cohabitantsHomeless: bool(input.spouseCohabitantsHomeless),
        houseOk: bool(input.spouseHouseOk),
        combinedRent: rent + sRent,
        capLeft: Math.max(0, RULES.rentCap - base),
        creditEffective: withLocal(sCredit).total
      };

      // 2027년 지급분 — 부부 합산 한도도 1,400만원으로 확대(개정안 제95조의2 제2항)
      var sBaseNext = Math.max(0, Math.min(sRent, Math.max(0, RULES.next.rentCap - nextBase)));
      var sCreditNext = Math.round(sBaseNext * sRate);
      nextYear.spouse = {
        eligible: sEligible,
        rent: sRent,
        rate: sRate,
        rateLabel: rateLabelOf(sRate),
        base: sBaseNext,
        credit: sCreditNext,
        creditEffective: withLocal(sCreditNext).total,
        capLeft: Math.max(0, RULES.next.rentCap - nextBase),
        diff: withLocal(sCreditNext).total - withLocal(sCredit).total
      };
    }

    return {
      ok: true,
      input: {
        gross: gross,
        totalIncome: num(input.totalIncome),
        rentAnnual: rent,
        children: children,
        taxable: num(input.taxable)
      },
      eligibility: el,
      tax: tax,
      rate: rate,
      rateLabel: el.rateLabel,
      rent: rent,
      rentBase: base,
      rentCap: RULES.rentCap,
      excess: excess,
      credit: {
        base: base,
        rate: rate,
        raw: creditRaw,
        applied: creditApplied,
        localTax: creditLocalTax,
        effective: creditEffective,
        capped: creditRaw > creditApplied
      },
      cash: {
        before: before,
        after: after,
        deltaDeduction: cashDelta,
        taxSaving: cashTax,
        effective: cashEffective.total,
        rate: tax.rate,
        rateLabel: fmtPct(tax.rate * (1 + RULES.localRate)),
        gap: before.gap
      },
      excessCash: {
        rent: excess,
        deltaDeduction: excessDelta,
        effective: excessEffective.total
      },
      creditOption: {
        creditEffective: creditEffective,
        excessEffective: excessEffective.total,
        effective: creditOptionEffective
      },
      cashOption: {
        effective: cashEffective.total
      },
      better: better,
      diff: diff,
      spouse: spouse,
      nextYear: nextYear,
      notes: notes
    };
  }

  /* ------------------------------------------------------------------------
     복사용 요약문
     ------------------------------------------------------------------------ */
  function summaryText(result, opts) {
    opts = opts || {};
    if (!result || !result.ok) return '계산 결과가 없습니다.';
    var r = result;
    var L = [];
    L.push('[2026년 귀속 월세 세액공제 — 내 계산 결과]');
    L.push('· 총급여 ' + fmtMan(r.input.gross) + ' · 연간 월세 ' + fmtMan(r.rent) + ' · 자녀 ' + r.input.children + '명');
    L.push('· 요건: ' + (r.eligibility.eligible ? '충족 (' + r.rateLabel + ' 공제율)' : '미충족 — ' + r.eligibility.checks.filter(function (c) { return !c.ok; }).map(function (c) { return c.label; }).join(', ')));
    if (r.eligibility.eligible) {
      L.push('· 월세 세액공제: 공제대상 ' + fmtMan(r.credit.base) + ' × ' + r.rateLabel + ' = ' + fmtWon(r.credit.applied) +
        ' (산출세액 기준) → 지방소득세 포함 ' + fmtWon(r.credit.effective));
    } else {
      L.push('· 월세 세액공제: 0원');
    }
    L.push('· 현금영수증 소득공제로 돌릴 때: 추가 소득공제 ' + fmtWon(r.cash.deltaDeduction) +
      ' → 지방소득세 포함 ' + fmtWon(r.cash.effective));
    if (r.excess > 0) {
      L.push('· 한도 초과분 ' + fmtMan(r.excess) + '을 현금영수증으로: ' + fmtWon(r.excessCash.effective));
    }
    L.push('· 결론: ' + (r.better === 'credit'
      ? '월세 세액공제가 ' + fmtWon(r.diff) + ' 더 유리합니다'
      : (r.better === 'cash' ? '현금영수증 소득공제가 ' + fmtWon(r.diff) + ' 더 유리합니다' : '두 방법 모두 환급액이 없습니다')));
    if (r.spouse && r.spouse.enabled) {
      L.push('· 배우자(주말부부) 추가공제: ' + fmtMan(r.spouse.base) + ' × ' + r.spouse.rateLabel + ' = ' + fmtWon(r.spouse.credit) +
        ' (부부 합산 월세 ' + fmtMan(r.spouse.combinedRent) + ', 한도 1,000만원)');
    }
    if (r.nextYear) {
      var n = r.nextYear;
      L.push('· 2027년 지급분(한도 ' + fmtMan(n.rentCap) + (n.youth ? ' · 청년 17%' : '') + '): 세액공제 ' +
        fmtWon(n.applied) + ' → 지방소득세 포함 ' + fmtWon(n.effective) +
        (n.diff > 0 ? ' (2026년 지급분보다 ' + fmtWon(n.diff) + ' 증가)'
          : (n.diff < 0 ? ' (2026년 지급분보다 ' + fmtWon(-n.diff) + ' 감소)' : ' (2026년 지급분과 같음)')));
      L.push('  ※ 2027년 기준은 2026.12.2. 국회 의결 개정안(' + RULES.next.statusLabel + ')으로, 2027.1.1. 이후 지급분부터 적용됩니다.');
    }
    if (opts.url) L.push('· 내 조건으로 다시 계산: ' + opts.url);
    L.push('※ ' + RULES.asOf + ' 기준 ' + RULES.lawName + '로 계산한 추정치입니다. 결정세액은 다른 소득공제·세액공제에 따라 달라집니다.');
    return L.join('\n');
  }

  return {
    RULES: RULES,
    areaLimit: areaLimit,
    rentBase: rentBase,
    creditRate: creditRate,
    creditRateNext: creditRateNext,
    rateLabelOf: rateLabelOf,
    eligibility: eligibility,
    bracketOf: bracketOf,
    bracketTax: bracketTax,
    estimateTax: estimateTax,
    taxInfo: taxInfo,
    withLocal: withLocal,
    cashDeduction: cashDeduction,
    compare: compare,
    summaryText: summaryText,
    fmtWon: fmtWon,
    fmtMan: fmtMan,
    fmtPct: fmtPct,
    comma: comma
  };
});
