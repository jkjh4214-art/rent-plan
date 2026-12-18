/* ==========================================================================
   월세플랜 — 화면 동작 (app.js)
   계산은 engine.js(RentPlan)가 전담. 여기서는 입력·표시·공유만 다룬다.
   ========================================================================== */
(function () {
  'use strict';

  var E = window.RentPlan;
  if (!E) return;

  var MAN = 10000;
  var $ = function (id) { return document.getElementById(id); };

  var state = {
    gross: 50000000,        // 총급여
    income: 0,              // 종합소득금액
    rent: 6000000,          // 연간 월세
    children: 0,
    status: 'owner',
    ownerDed: false,
    homeless: true,
    movedIn: true,
    area: 59,
    region: 'metro',
    price: 0,
    contract: 'self',
    spouse: { on: false, gross: 50000000, rent: 6000000, city: true, cohabit: true, house: true },
    youth: false,          // 2027년 청년 17% 비교용(만 15~34세)
    cardCredit: 0,
    cardDebit: 0,
    cardMarket: 0,
    cardTransit: 0,
    taxable: 0
  };

  var lastResult = null;
  var cardDrawn = false;

  /* ── 도우미 ───────────────────────────────────────────── */
  function digitsOnly(s) {
    return String(s == null ? '' : s).replace(/[^\d.]/g, '');
  }
  function toWon(s) {
    var d = digitsOnly(s).replace(/\./g, '');
    if (!d) return 0;
    return Math.min(Number(d), 1000000000) * MAN;
  }
  function toMan(n) { return E.comma(Math.round(n / MAN)); }
  function num(el, fallback) {
    if (!el) return fallback;
    var v = Number(String(el.value).replace(/,/g, ''));
    return isFinite(v) ? v : fallback;
  }
  function setText(id, v) { var el = $(id); if (el) el.textContent = v; }
  function setHTML(id, v) { var el = $(id); if (el) el.innerHTML = v; }
  function show(id, on) { var el = $(id); if (el) el.classList[on ? 'remove' : 'add']('hidden'); }
  function won(n) { return E.fmtWon(n); }
  function man(n) { return E.fmtMan(n); }

  /* ── 입력 읽기 ───────────────────────────────────────── */
  function readInputs() {
    state.gross = toWon($('gross') ? $('gross').value : '5000');
    state.income = toWon($('income') ? $('income').value : '0');
    state.rent = toWon($('rent') ? $('rent').value : '600');
    state.children = num($('children'), 0);
    state.status = $('status') ? $('status').value : 'owner';
    state.ownerDed = !!($('owner-ded') && $('owner-ded').checked);
    state.homeless = !!($('homeless') && $('homeless').checked);
    state.movedIn = !!($('moved') && $('moved').checked);
    state.area = Number(digitsOnly($('area') ? $('area').value : '59')) || 0;
    state.region = $('region') ? $('region').value : 'metro';
    state.price = toWon($('price') ? $('price').value : '0');
    state.contract = $('contract') ? $('contract').value : 'self';
    state.spouse.on = !!($('spouse-on') && $('spouse-on').checked);
    state.spouse.gross = toWon($('spouse-gross') ? $('spouse-gross').value : '5000');
    state.spouse.rent = toWon($('spouse-rent') ? $('spouse-rent').value : '600');
    state.spouse.city = !!($('spouse-city') && $('spouse-city').checked);
    state.spouse.cohabit = !!($('spouse-cohabit') && $('spouse-cohabit').checked);
    state.spouse.house = !!($('spouse-house') && $('spouse-house').checked);
    state.cardCredit = toWon($('card-credit') ? $('card-credit').value : '0');
    state.cardDebit = toWon($('card-debit') ? $('card-debit').value : '0');
    state.cardMarket = toWon($('card-market') ? $('card-market').value : '0');
    state.cardTransit = toWon($('card-transit') ? $('card-transit').value : '0');
    state.taxable = toWon($('taxable') ? $('taxable').value : '0');
    state.youth = !!($('youth') && $('youth').checked);

    show('owner-ded-wrap', state.status === 'member');
    show('spouse-fields', state.spouse.on);
  }

  function writeInputs() {
    if ($('gross')) $('gross').value = toMan(state.gross);
    if ($('income')) $('income').value = toMan(state.income);
    if ($('rent')) $('rent').value = toMan(state.rent);
    if ($('children')) $('children').value = String(state.children);
    if ($('status')) $('status').value = state.status;
    if ($('owner-ded')) $('owner-ded').checked = state.ownerDed;
    if ($('homeless')) $('homeless').checked = state.homeless;
    if ($('moved')) $('moved').checked = state.movedIn;
    if ($('area')) $('area').value = String(state.area);
    if ($('region')) $('region').value = state.region;
    if ($('price')) $('price').value = toMan(state.price);
    if ($('contract')) $('contract').value = state.contract;
    if ($('spouse-on')) $('spouse-on').checked = state.spouse.on;
    if ($('spouse-gross')) $('spouse-gross').value = toMan(state.spouse.gross);
    if ($('spouse-rent')) $('spouse-rent').value = toMan(state.spouse.rent);
    if ($('spouse-city')) $('spouse-city').checked = state.spouse.city;
    if ($('spouse-cohabit')) $('spouse-cohabit').checked = state.spouse.cohabit;
    if ($('spouse-house')) $('spouse-house').checked = state.spouse.house;
    if ($('card-credit')) $('card-credit').value = toMan(state.cardCredit);
    if ($('card-debit')) $('card-debit').value = toMan(state.cardDebit);
    if ($('card-market')) $('card-market').value = toMan(state.cardMarket);
    if ($('card-transit')) $('card-transit').value = toMan(state.cardTransit);
    if ($('taxable')) $('taxable').value = toMan(state.taxable);
    if ($('youth')) $('youth').checked = state.youth;

    show('owner-ded-wrap', state.status === 'member');
    show('spouse-fields', state.spouse.on);
  }

  function toEngineInput() {
    return {
      gross: state.gross,
      totalIncome: state.income,
      rentAnnual: state.rent,
      children: state.children,
      homeless: state.homeless,
      status: state.status,
      ownerHousingDeduction: state.ownerDed,
      area: state.area,
      region: state.region,
      price: state.price,
      movedIn: state.movedIn,
      contract: state.contract,
      spouseEnabled: state.spouse.on,
      spouseGross: state.spouse.gross,
      spouseRent: state.spouse.rent,
      spouseOtherCity: state.spouse.city,
      spouseCohabitantsHomeless: state.spouse.cohabit,
      spouseHouseOk: state.spouse.house,
      cashCredit: state.cardCredit,
      cashDebit: state.cardDebit,
      cashMarket: state.cardMarket,
      cashTransit: state.cardTransit,
      taxable: state.taxable,
      youth: state.youth
    };
  }

  /* ── 화면 그리기 ─────────────────────────────────────── */
  function render() {
    var res = E.compare(toEngineInput());
    if (!res.ok) {
      setText('verdict-title', '총급여를 입력해 주세요');
      setText('verdict-sub', res.message || '');
      return;
    }
    lastResult = res;
    var el = res.eligibility;

    /* 판정 카드 */
    var v = $('verdict');
    if (v) {
      v.classList.remove('warn', 'bad');
      if (!el.eligible) v.classList.add('bad');
      else if (res.better === 'cash') v.classList.add('warn');
    }
    if (!el.eligible) {
      setText('verdict-tag', '요건 미충족');
      setText('verdict-title', '월세 세액공제는 받을 수 없습니다');
      if (res.cashOption.effective > 0) {
        setHTML('verdict-sub', '현금영수증 소득공제로 바꾸면 <b>' + won(res.cashOption.effective) + '</b>을 돌려받습니다.');
      } else {
        setText('verdict-sub', '현금영수증으로 돌려도 카드 사용액이 문턱을 넘지 못해 환급액이 없습니다.');
      }
    } else if (res.better === 'credit') {
      setText('verdict-tag', '요건 충족 · 세액공제 유리');
      setText('verdict-title', '월세 세액공제가 유리합니다');
      setHTML('verdict-sub', '연 <b>' + won(res.creditOption.effective) + '</b>을 돌려받습니다.' +
        (res.cashOption.effective > 0 ? ' 현금영수증으로 돌리는 것보다 <b>' + won(res.diff) + '</b> 더 많습니다.' : ''));
    } else {
      setText('verdict-tag', '요건 충족 · 현금영수증 유리');
      setText('verdict-title', '현금영수증 소득공제가 유리합니다');
      setHTML('verdict-sub', '연 <b>' + won(res.cashOption.effective) + '</b>을 돌려받습니다. 세액공제보다 <b>' + won(res.diff) + '</b> 더 많습니다.');
    }

    /* KPI */
    setText('kpi-credit', won(res.credit.applied));
    setText('kpi-credit-foot', '공제대상 ' + man(res.credit.base) + ' × ' + (res.rateLabel === '—' ? '0%' : res.rateLabel));
    setText('kpi-credit-eff', won(res.credit.effective));
    setText('kpi-credit-eff-foot', '산출세액 기준 ' + won(res.credit.applied) + ' × 1.1');
    setText('kpi-cash', won(res.cashOption.effective));
    setText('kpi-cash-foot', '추가 소득공제 ' + man(res.cash.deltaDeduction));
    setText('kpi-diff', res.diff > 0 ? won(res.diff) : '0원');
    setText('kpi-diff-foot', res.better === 'credit' ? '세액공제 쪽이 유리' : (res.better === 'cash' ? '현금영수증 쪽이 유리' : '차이 없음'));

    setText('tax-basis', res.tax.estimated ? '산출세액 추정 · 한계세율 ' + E.fmtPct(res.tax.rate * 1.1) : '과세표준 입력 · 한계세율 ' + E.fmtPct(res.tax.rate * 1.1));

    /* 요건 체크리스트 */
    var okCount = el.checks.filter(function (c) { return c.ok; }).length;
    setText('check-summary', okCount + '/' + el.checks.length + ' 충족');
    setHTML('checks', el.checks.map(function (c) {
      return '<li class="' + (c.ok ? 'yes' : 'no') + '">' +
        '<span class="mk" aria-hidden="true">' + (c.ok ? '✓' : '!') + '</span>' +
        '<span><b>' + c.label + '</b><span>' + c.detail + '</span></span>' +
        '</li>';
    }).join(''));

    /* 비교 표 */
    var rows = [
      ['공제 방식', '산출세액에서 직접 차감', '과세표준을 줄이는 소득공제'],
      ['공제대상 금액', man(res.credit.base), man(res.rent)],
      ['적용 비율', (res.rateLabel === '—' ? '—' : res.rateLabel + ' (세액공제)'), '30% (문턱 초과분)'],
      ['소득세 감소', won(res.credit.applied), won(res.cash.taxSaving)],
      ['지방소득세 10%', won(res.credit.localTax), won(res.cashOption.effective - res.cash.taxSaving)],
      ['합계 (실질)', won(res.credit.effective), won(res.cashOption.effective)]
    ];
    setHTML('compare-body', rows.map(function (r, i) {
      var cls = i === rows.length - 1 ? ' class="total"' : '';
      var winCredit = i === rows.length - 1 && res.better === 'credit' ? ' win' : '';
      var winCash = i === rows.length - 1 && res.better === 'cash' ? ' win' : '';
      return '<tr' + cls + '><td>' + r[0] + '</td>' +
        '<td class="num' + winCredit + '" data-label="월세 세액공제">' + r[1] + '</td>' +
        '<td class="num' + winCash + '" data-label="현금영수증">' + r[2] + '</td></tr>';
    }).join(''));

    setText('compare-note', res.cash.deltaDeduction === 0 && res.rent > 0 && res.cash.gap > 0
      ? '현금영수증 쪽은 카드 사용액이 총급여 25% 문턱(' + man(res.cash.before.threshold) + ')을 넘지 못해 0원으로 계산됐습니다.'
      : '세액공제는 산출세액에서 직접 빼고, 소득공제는 과세표준을 줄여 한계세율(' + E.fmtPct(res.tax.rate * 1.1) + ', 지방세 포함)만큼 세금이 줄어듭니다.');

    /* 바 */
    var maxV = Math.max(res.creditOption.effective, res.cashOption.effective, 1);
    setHTML('bars',
      '<div class="bar-row"><span>세액공제</span><span class="bar-track"><span class="bar-fill" style="width:' +
        Math.round(res.creditOption.effective / maxV * 100) + '%"></span></span><b>' + won(res.creditOption.effective) + '</b></div>' +
      '<div class="bar-row cash"><span>현금영수증</span><span class="bar-track"><span class="bar-fill" style="width:' +
        Math.round(res.cashOption.effective / maxV * 100) + '%"></span></span><b>' + won(res.cashOption.effective) + '</b></div>');

    /* 한도 초과분 */
    if (res.excess > 0) {
      show('excess-box', true);
      setHTML('excess-box',
        '<span class="cl-title">월세 한도 초과분 ' + man(res.excess) + '</span>' +
        '세액공제는 연 1,000만원까지만 적용됩니다. 초과분을 현금영수증 소득공제로 돌리면 ' +
        (res.excessCash.effective > 0
          ? '<b>' + won(res.excessCash.effective) + '</b>을 더 돌려받습니다(추가 소득공제 ' + man(res.excessCash.deltaDeduction) + ').'
          : '지금 카드 사용액으로는 추가 공제가 없습니다. 카드 사용액이 총급여 25% 문턱을 넘어야 합니다.'));
    } else {
      show('excess-box', false);
    }

    /* 배우자 */
    if (res.spouse && res.spouse.enabled) {
      show('spouse-box', true);
      var s = res.spouse;
      if (s.eligible) {
        setHTML('spouse-box',
          '<span class="cl-title">배우자(주말부부) 추가공제 ' + won(s.credit) + '</span>' +
          '배우자 월세 ' + man(s.rent) + ' 중 <b>' + man(s.base) + '</b> × ' + s.rateLabel + ' = ' + won(s.credit) +
          ' (지방소득세 포함 ' + won(s.creditEffective) + '). 부부 합산 월세 ' + man(s.combinedRent) +
          ' / 한도 1,000만원 — 남은 한도 ' + man(s.capLeft) + '.');
      } else {
        var why = [];
        if (!(s.gross > 0 && s.gross <= 80000000)) why.push('배우자 총급여 8,000만원 초과');
        if (!s.otherCity) why.push('같은 시·군·구 거주');
        if (!s.cohabitantsHomeless) why.push('배우자와 동거하는 직계존비속 유주택');
        if (!s.houseOk) why.push('배우자 주택 요건 미충족');
        setHTML('spouse-box',
          '<span class="cl-title">배우자 추가공제 불가</span>' + why.join(' · '));
      }
    } else {
      show('spouse-box', false);
    }

    /* 주의 */
    setHTML('notes', res.notes.map(function (n) { return '<li>' + n + '</li>'; }).join(''));

    /* 2027년 확대 비교 */
    renderNext(res);

    /* 요약문 */
    var txt = E.summaryText(res, { url: shareUrl() });
    var out = $('summary-out');
    if (out) out.value = txt;

    drawCard(res);
    updateUrl();
  }

  /* ── 2027년 확대 비교 ────────────────────────────────── */
  function renderNext(res) {
    var n = res.nextYear;
    if (!n) return;
    var cur = res.credit;

    setText('next-now', won(cur.effective));
    setText('next-up', won(n.effective));
    setText('next-now-foot', '한도 ' + man(res.rentCap) + ' · ' + (res.rateLabel === '—' ? '공제율 없음' : res.rateLabel));
    setText('next-up-foot', '한도 ' + man(n.rentCap) + ' · ' + (n.rateLabel === '—' ? '공제율 없음' : n.rateLabel));

    var diffEl = $('next-diff');
    if (diffEl) {
      diffEl.classList.remove('up');
      if (!res.eligibility.eligible) {
        diffEl.textContent = '월세 세액공제 요건을 못 채우면 2027년에도 환급액이 없습니다.';
      } else if (n.diff > 0) {
        diffEl.classList.add('up');
        diffEl.innerHTML = '2027년 지급분이면 연 <b>' + won(n.diff) + '</b> 더 돌려받습니다.';
      } else {
        diffEl.textContent = '지금 조건에서는 2027년에도 환급액이 같습니다.';
      }
    }

    var rows = [
      ['공제대상 월세 한도', man(res.rentCap), man(n.rentCap)],
      ['내 월세 중 공제대상', man(cur.base), man(n.base)],
      ['적용 공제율', res.rateLabel === '—' ? '—' : res.rateLabel, n.rateLabel === '—' ? '—' : n.rateLabel],
      ['세액공제 (산출세액 한도)', won(cur.applied), won(n.applied)],
      ['지방소득세 10%', won(cur.localTax), won(n.localTax)],
      ['실질 환급액', won(cur.effective), won(n.effective)]
    ];
    setHTML('next-body', rows.map(function (r, i) {
      var last = i === rows.length - 1;
      var win = last && n.diff > 0 ? ' win' : '';
      return '<tr' + (last ? ' class="total"' : '') + '><td>' + r[0] + '</td>' +
        '<td class="num" data-label="2026년 지급분">' + r[1] + '</td>' +
        '<td class="num' + win + '" data-label="2027년 지급분">' + r[2] + '</td></tr>';
    }).join(''));

    var notes = [];
    notes.push('2027년에 지급한 월세는 2028년 1~2월 연말정산에서 반영됩니다. 2027년 1~2월 연말정산은 2026년 지급분이라 한도 ' + man(res.rentCap) + ' 그대로입니다.');
    if (n.youth) {
      notes.push('청년 17%는 2027.1.1.~2029.12.31. 지급분에 적용되고, 나이를 세는 기준일은 시행령으로 정해집니다(정부 설명 15~34세).');
    } else if (res.rateLabel === '15%') {
      notes.push('청년이 아니면 2027년에도 총급여 5,500만원 초과 구간은 15%입니다. 청년이면 소득 구간과 관계없이 17%가 됩니다.');
    }
    if (n.excess > 0) {
      notes.push('2027년에도 한도를 넘는 ' + man(n.excess) + '은 세액공제 대상이 아닙니다. 그 부분만 현금영수증 소득공제로 돌릴 수 있습니다.');
    }
    if (n.spouse && n.spouse.eligible) {
      notes.push('배우자(주말부부) 몫도 부부 합산 한도 ' + man(n.rentCap) + ' 안에서 ' + man(n.spouse.base) + ' × ' +
        n.spouse.rateLabel + ' = ' + won(n.spouse.credit) + '으로 늘어납니다(2026년 ' + won(res.spouse.credit) + ').');
    }
    if (n.capped) {
      notes.push('산출세액(' + won(res.tax.tax) + ')이 공제액보다 작아 2027년에도 산출세액까지만 반영됩니다.');
    }
    notes.push('근거: 조세특례제한법 개정안(의안 2223419) 제95조의2·부칙 제55조, 재정경제부 2026-12-03 보도참고. 2026-12-15 국무회의 공포안 의결, 시행령에 따라 달라질 수 있습니다.');
    setHTML('next-notes', notes.map(function (t) { return '<li>' + t + '</li>'; }).join(''));
  }

  /* ── URL ──────────────────────────────────────────────── */
  var PARAMS = [
    ['g', 'gross', 1], ['ti', 'income', 1], ['r', 'rent', 1], ['ch', 'children', 0],
    ['st', 'status', 0], ['od', 'ownerDed', 0], ['hm', 'homeless', 0], ['ar', 'area', 0],
    ['rg', 'region', 0], ['pr', 'price', 1], ['mv', 'movedIn', 0], ['ct', 'contract', 0],
    ['cc', 'cardCredit', 1], ['cd', 'cardDebit', 1], ['mk', 'cardMarket', 1], ['tr', 'cardTransit', 1],
    ['tx', 'taxable', 1], ['yt', 'youth', 0]
  ];

  function encodeState() {
    var p = [];
    PARAMS.forEach(function (k) {
      var v = state[k[1]];
      if (k[1] === 'area') p.push(k[0] + '=' + state.area);
      else if (k[2]) p.push(k[0] + '=' + Math.round(v / MAN));
      else p.push(k[0] + '=' + (typeof v === 'boolean' ? (v ? 1 : 0) : v));
    });
    if (state.spouse.on) {
      p.push('sp=1');
      p.push('sg=' + Math.round(state.spouse.gross / MAN));
      p.push('sr=' + Math.round(state.spouse.rent / MAN));
      p.push('sc=' + (state.spouse.city ? 1 : 0));
      p.push('sh=' + (state.spouse.cohabit ? 1 : 0));
      p.push('shh=' + (state.spouse.house ? 1 : 0));
    }
    return '?' + p.join('&');
  }

  function shareUrl() {
    try {
      return location.origin + location.pathname + encodeState();
    } catch (e) {
      return '';
    }
  }

  function updateUrl() {
    try {
      history.replaceState(null, '', location.pathname + encodeState());
    } catch (e) { /* file:// 등 */ }
  }

  function loadFromUrl() {
    var q = String((typeof location !== 'undefined' && location.search) || '');
    if (!q || q.length < 2) return;
    var map = {};
    q.replace(/^\?/, '').split('&').forEach(function (kv) {
      var p = kv.split('=');
      if (p[0]) map[p[0]] = decodeURIComponent(p[1] || '');
    });
    function setBool(key, prop) {
      if (map[key] === undefined) return;
      state[prop] = map[key] === '1' || map[key] === 'true';
    }
    PARAMS.forEach(function (k) {
      if (map[k[0]] === undefined) return;
      var v = map[k[0]];
      if (k[1] === 'area') state.area = Number(v) || 0;
      else if (k[1] === 'status') state.status = v === 'member' ? 'member' : 'owner';
      else if (k[1] === 'region') state.region = v === 'rural' ? 'rural' : 'metro';
      else if (k[1] === 'contract') state.contract = (v === 'dependent' || v === 'none') ? v : 'self';
      else if (k[2]) state[k[1]] = (Number(v) || 0) * MAN;
      else state[k[1]] = Number(v) || 0;
    });
    setBool('od', 'ownerDed');
    setBool('hm', 'homeless');
    setBool('mv', 'movedIn');
    setBool('yt', 'youth');
    if (map.sp === '1') {
      state.spouse.on = true;
      if (map.sg !== undefined) state.spouse.gross = (Number(map.sg) || 0) * MAN;
      if (map.sr !== undefined) state.spouse.rent = (Number(map.sr) || 0) * MAN;
      state.spouse.city = map.sc !== '0';
      state.spouse.cohabit = map.sh !== '0';
      state.spouse.house = map.shh !== '0';
    }
  }

  /* ── 결과 카드 (Canvas PNG) ───────────────────────────── */
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCard(res) {
    var cv = $('card-canvas');
    if (!cv || !cv.getContext) return;
    var ctx = cv.getContext('2d');
    if (!ctx) return;
    var W = 1080, H = 1350;
    var F = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif';

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#f7f7f4';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#e9eefa';
    ctx.beginPath(); ctx.arc(940, 120, 260, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#1d3f72';
    roundRect(ctx, 64, 64, 68, 68, 20); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 40px ' + F;
    ctx.fillText('월', 78, 112);

    ctx.fillStyle = '#1c2330';
    ctx.font = '800 34px ' + F;
    ctx.fillText('월세플랜', 150, 108);
    ctx.fillStyle = '#6b7482';
    ctx.font = '600 19px ' + F;
    ctx.fillText('월세 세액공제 vs 현금영수증 소득공제 · 2026년 귀속', 150, 136);

    ctx.fillStyle = '#1c2330';
    ctx.font = '800 54px ' + F;
    ctx.fillText(res.eligibility.eligible ? '월세 세액공제' : '월세 세액공제 미충족', 64, 236);
    ctx.fillStyle = '#162f56';
    ctx.font = '800 60px ' + F;
    ctx.fillText(res.eligibility.eligible ? '연 ' + won(res.creditOption.effective) : '현금영수증으로 ' + won(res.cashOption.effective), 64, 306);

    ctx.fillStyle = '#3c4552';
    ctx.font = '500 25px ' + F;
    ctx.fillText('총급여 ' + man(state.gross) + ' · 연간 월세 ' + man(state.rent) +
      ' · ' + (res.rateLabel === '—' ? '공제율 없음' : res.rateLabel + ' 공제율'), 64, 356);

    /* 수치 카드 3개 */
    var cards = [
      ['세액공제 (산출세액 기준)', won(res.credit.applied), res.rateLabel === '—' ? '공제율 없음' : res.rateLabel + ' 공제율'],
      ['지방소득세 포함 실질', won(res.credit.effective), '세액공제 × 1.1'],
      ['현금영수증으로', won(res.cashOption.effective), '추가 소득공제 ' + man(res.cash.deltaDeduction)]
    ];
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, 64, 400, 952, 230, 24); ctx.fill();
    ctx.strokeStyle = '#e2e4e2'; ctx.lineWidth = 2;
    roundRect(ctx, 64, 400, 952, 230, 24); ctx.stroke();

    cards.forEach(function (c, i) {
      var x = 100 + i * 312;
      ctx.fillStyle = '#6b7482';
      ctx.font = '600 20px ' + F;
      ctx.fillText(c[0], x, 448);
      ctx.fillStyle = i === 1 ? '#162f56' : '#1c2330';
      ctx.font = '800 38px ' + F;
      ctx.fillText(c[1], x, 506);
      ctx.fillStyle = '#6b7482';
      ctx.font = '500 19px ' + F;
      ctx.fillText(c[2], x, 546);
    });

    /* 결론 */
    ctx.fillStyle = res.better === 'cash' ? '#b45309' : '#162f56';
    ctx.font = '800 30px ' + F;
    var verdictLine = res.eligibility.eligible
      ? (res.better === 'credit'
          ? '월세 세액공제가 ' + won(res.diff) + ' 더 유리합니다'
          : '현금영수증이 ' + won(res.diff) + ' 더 유리합니다')
      : (res.cashOption.effective > 0
          ? '현금영수증 소득공제로 ' + won(res.cashOption.effective) + ' 환급'
          : '두 방법 모두 환급액이 없습니다');
    ctx.fillText(verdictLine, 64, 682);

    /* 요건 요약 */
    ctx.fillStyle = '#1c2330';
    ctx.font = '800 28px ' + F;
    ctx.fillText('내 요건 ' + res.eligibility.checks.filter(function (c) { return c.ok; }).length +
      '/' + res.eligibility.checks.length + ' 충족', 64, 758);
    var rows = res.eligibility.checks.slice(0, 6);
    rows.forEach(function (c, i) {
      var y = 806 + i * 44;
      ctx.fillStyle = c.ok ? '#0f766e' : '#9a3412';
      ctx.font = '800 24px ' + F;
      ctx.fillText(c.ok ? '✓' : '!', 64, y);
      ctx.fillStyle = '#3c4552';
      ctx.font = '500 23px ' + F;
      var label = c.label.length > 30 ? c.label.slice(0, 30) + '…' : c.label;
      ctx.fillText(label, 96, y);
    });

    /* 하단 안내 */
    ctx.strokeStyle = '#e2e4e2';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(64, 1096); ctx.lineTo(1016, 1096); ctx.stroke();
    ctx.fillStyle = '#3c4552';
    ctx.font = '500 21px ' + F;
    ctx.fillText('2026년 귀속 · 세액공제 15~17% · 연 1,000만원 한도(세대주·배우자 합산)', 64, 1140);
    if (res.nextYear) {
      var ny = res.nextYear;
      ctx.fillStyle = '#0f766e';
      ctx.font = '700 23px ' + F;
      ctx.fillText('2027년 지급분(한도 ' + man(ny.rentCap) + (ny.youth ? ' · 청년 17%' : '') + '): ' + won(ny.effective) +
        (ny.diff > 0 ? ' (+' + won(ny.diff) + ')' : ''), 64, 1176);
    }
    ctx.fillStyle = '#6b7482';
    ctx.font = '500 20px ' + F;
    ctx.fillText('결정세액은 다른 소득공제·세액공제에 따라 달라지므로 참고용으로 쓰세요.', 64, 1216);

    cardDrawn = true;
  }

  /* ── 공유 동작 ────────────────────────────────────────── */
  var SHARE_DEFAULT = '이미지는 휴대폰 갤러리·PC 다운로드 폴더에 저장됩니다. 공유 링크에는 조건 숫자만 담기고 이름·주민등록번호·계좌번호는 담기지 않습니다.';

  function flash(msg) {
    var el = $('share-msg');
    if (!el) return;
    el.textContent = msg;
    el.style.color = 'var(--accent-deep)';
    clearTimeout(flash._t);
    flash._t = setTimeout(function () {
      el.style.color = '';
      el.textContent = SHARE_DEFAULT;
    }, 4000);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        resolve();
      } catch (e) { reject(e); }
    });
  }

  function bindShare() {
    var copyBtn = $('btn-copy');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      if (!lastResult) return;
      copyText(E.summaryText(lastResult, { url: shareUrl() }))
        .then(function () { flash('결과 요약을 복사했습니다. 카카오톡·메모에 붙여 넣으세요.'); })
        .catch(function () { flash('복사가 막혔습니다. 아래 요약문을 길게 눌러 복사하세요.'); });
    });

    var pngBtn = $('btn-png');
    if (pngBtn) pngBtn.addEventListener('click', function () {
      var cv = $('card-canvas');
      if (!cv) return;
      try {
        var url = cv.toDataURL('image/png');
        var a = document.createElement('a');
        a.href = url;
        a.download = '월세플랜-결과-' + (state.rent / MAN) + '만원.png';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        flash('결과 카드를 저장했습니다.');
      } catch (e) {
        flash('이미지 저장이 막혔습니다. 화면을 캡처해 주세요.');
      }
    });

    var linkBtn = $('btn-link');
    if (linkBtn) linkBtn.addEventListener('click', function () {
      copyText(shareUrl())
        .then(function () { flash('조건 링크를 복사했습니다.'); })
        .catch(function () { flash('링크 복사가 막혔습니다. 주소창의 주소를 복사하세요.'); });
    });
  }

  /* ── 입력 이벤트 ──────────────────────────────────────── */
  function bindInputs() {
    var ids = ['gross', 'income', 'rent', 'children', 'status', 'owner-ded', 'homeless', 'moved',
      'area', 'region', 'price', 'contract', 'spouse-on', 'spouse-gross', 'spouse-rent',
      'spouse-city', 'spouse-cohabit', 'spouse-house', 'card-credit', 'card-debit',
      'card-market', 'card-transit', 'taxable', 'youth'];
    ids.forEach(function (id) {
      var el = $(id);
      if (!el || !el.addEventListener) return;
      el.addEventListener('input', onInput);
      el.addEventListener('change', onInput);
    });

    var grossBtns = document.querySelectorAll('[data-gross]');
    if (grossBtns && grossBtns.forEach) grossBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        if ($('gross')) $('gross').value = E.comma(Number(b.getAttribute('data-gross')));
        markOn(b);
        onInput();
      });
    });

    var rentBtns = document.querySelectorAll('[data-rent-month]');
    if (rentBtns && rentBtns.forEach) rentBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        var monthly = Number(b.getAttribute('data-rent-month')) || 0;
        if ($('rent')) $('rent').value = E.comma(monthly * 12);
        markOn(b);
        onInput();
      });
    });

    var priceBtns = document.querySelectorAll('[data-price]');
    if (priceBtns && priceBtns.forEach) priceBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        if ($('price')) $('price').value = E.comma(Number(b.getAttribute('data-price')));
        markOn(b);
        onInput();
      });
    });
  }

  function markOn(btn) {
    var group = btn.parentNode;
    if (!group || !group.querySelectorAll) return;
    group.querySelectorAll('button').forEach(function (x) { x.classList.remove('on'); });
    btn.classList.add('on');
  }

  var renderTimer = null;
  function onInput() {
    readInputs();
    clearTimeout(renderTimer);
    renderTimer = setTimeout(render, 60);
  }

  /* ── 시작 ─────────────────────────────────────────────── */
  function init() {
    loadFromUrl();
    writeInputs();
    bindInputs();
    bindShare();
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.RentPlanApp = { state: state, render: render, shareUrl: shareUrl, encodeState: encodeState };
})();
