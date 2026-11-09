import { won, calcPay, validBizNo } from './calc.js';
import { decodeShare } from './share.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => Number(String(v).replace(/[^\d]/g, '')) || 0;

function moneyInputs(form) {
  form.querySelectorAll('input[inputmode=numeric]:not([name=biz_no])').forEach(i => i.addEventListener('input', () => {
    i.value = i.value ? won(num(i.value)) : '';
  }));
}

function vatMini(form) {
  moneyInputs(form);
  const draw = () => {
    const sale = Math.floor(num(form.sale.value) / 10), buy = Math.floor(num(form.buy.value) / 10);
    form.querySelector('[data-out=salesVat]').textContent = `${won(sale)}원`;
    form.querySelector('[data-out=buyVat]').textContent = `−${won(buy)}원`;
    const pay = sale - buy;
    form.querySelector('[data-out=payable]').textContent = pay < 0 ? `환급 ${won(-pay)}원` : `${won(pay)}원`;
  };
  form.addEventListener('input', draw);
  form.addEventListener('submit', e => e.preventDefault());
}

function pay(form) {
  moneyInputs(form);
  const out = form.parentElement.querySelector('[data-result]');
  const draw = () => {
    const r = calcPay({ kind: form.kind.value, pay: num(form.pay.value), nontax: num(form.nontax.value), dependents: Number(form.dependents.value) || 1 });
    const line = (t, v) => (v ? `<tr><th>${t}</th><td>${won(v)}원</td></tr>` : '');
    out.innerHTML = `<table class="ledger"><tbody>${line('국민연금', r.pension)}${line('건강보험', r.health)}${line('장기요양보험', r.care)}${line('고용보험', r.employment)}${line('소득세', r.incomeTax)}${line('지방소득세', r.localTax)}<tr><th>공제 합계</th><td>${won(r.deduct)}원</td></tr><tr class="sum"><th>실수령액</th><td>${won(r.net)}원</td></tr></tbody></table>`;
    const regular = form.kind.value === 'regular';
    form.nontax.closest('label').hidden = !regular;
    form.dependents.closest('label').hidden = !regular;
  };
  form.addEventListener('input', draw);
  form.addEventListener('submit', e => e.preventDefault());
  draw();
}

async function post(url, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || '요청을 처리하지 못했습니다.');
  return d;
}

function lookup(form) {
  const out = form.parentElement.querySelector('[data-result]');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const no = form.biz_no.value.replace(/\D/g, '');
    if (!validBizNo(no)) { out.innerHTML = '<p class="bad">사업자등록번호 형식에 맞지 않습니다. 숫자 10자리를 다시 확인해 주세요.</p>'; return; }
    out.innerHTML = '<p>조회하는 중입니다.</p>';
    try {
      const d = await post('/api/lookup', { biz_no: no });
      const shown = `${no.slice(0, 3)}-${no.slice(3, 5)}-${no.slice(5)}`;
      if (d.keyMissing) { out.innerHTML = `<p class="good">${shown}: 번호 형식은 맞습니다.</p><p class="bad">국세청 상태 조회 연결을 준비하고 있어 영업 상태는 아직 볼 수 없습니다. 홈택스의 사업자 상태 조회를 이용해 주세요.</p>`; return; }
      if (!d.status) { out.innerHTML = `<p class="bad">${shown}: 국세청에 등록되지 않은 번호로 나옵니다.</p>`; return; }
      out.innerHTML = `<table class="ledger"><tbody><tr><th>사업자번호</th><td>${shown}</td></tr><tr><th>상태</th><td>${esc(d.status)}</td></tr><tr><th>과세 유형</th><td>${esc(d.taxType)}</td></tr>${d.closedAt ? `<tr><th>폐업일</th><td>${esc(d.closedAt)}</td></tr>` : ''}</tbody></table>`;
    } catch (err) { out.innerHTML = `<p class="bad">${esc(err.message)}</p>`; }
  });
  // 홈 검색에서 넘어온 번호. 주소 # 뒤라 서버로 전송되지 않는다.
  const fromHome = location.hash.slice(1);
  if (/^\d{10}$/.test(fromHome)) { form.biz_no.value = fromHome; form.requestSubmit(); }
}

function stores(form) {
  const out = form.parentElement.querySelector('[data-result]');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    out.innerHTML = '<p>주소를 찾는 중입니다.</p>';
    try {
      const geo = await post('/api/geocode', { q: form.q.value });
      if (!geo.lat) { out.innerHTML = '<p class="bad">주소를 찾지 못했습니다. 시·구·동 이름으로 적어 주세요.</p>'; return; }
      out.innerHTML = '<p>주변 상가를 세는 중입니다.</p>';
      const d = await post('/api/stores', { lat: geo.lat, lng: geo.lng, radius: Number(form.radius.value) });
      if (d.keyMissing) { out.innerHTML = '<p class="bad">상가 정보 연결을 준비하고 있어 아직 집계할 수 없습니다.</p>'; return; }
      if (!d.total) { out.innerHTML = '<p>이 반경에서 집계된 상가가 없습니다. 반경을 넓혀 보세요.</p>'; return; }
      const max = d.groups[0].count;
      out.innerHTML = `<p class="big">반경 ${d.radius >= 1000 ? `${d.radius / 1000}km` : `${d.radius}m`} 안 상가 ${won(d.total)}곳${d.counted < d.total ? ` <small>(${won(d.counted)}곳 기준 집계)</small>` : ''}</p>
<ul class="bars">${d.groups.map(g => {
    const subs = Object.entries(g.subs).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${esc(k)} ${won(v)}`).join(', ');
    return `<li><div class="bar-head"><strong>${esc(g.name)}</strong><span>${won(g.count)}곳</span></div><div class="bar"><i style="width:${Math.max(2, Math.round(g.count / max * 100))}%"></i></div><small>${subs}</small></li>`;
  }).join('')}</ul>`;
    } catch (err) { out.innerHTML = `<p class="bad">${esc(err.message || '조회하지 못했습니다.')}</p>`; }
  });
}

const KIND = { regular: '정규직', daily: '일용직', biz: '사업소득', other: '기타소득' };

// 링크 내용은 누구나 지어낼 수 있으므로 작성자가 쓴 내용임을 화면에 밝힌다.
function share(box) {
  let d;
  try { d = decodeShare(location.hash.slice(1)); } catch { d = null; }
  if (!d) { box.innerHTML = '<h1>내용을 읽지 못했습니다</h1><p class="lead">링크가 잘렸거나 잘못되었습니다. 보낸 사람에게 다시 받아 주세요.</p>'; return; }
  const line = (t, v) => (v ? `<tr><th>${t}</th><td>${won(v)}원</td></tr>` : '');
  const text = (t, v) => (v ? `<tr><th>${t}</th><td>${esc(v)}</td></tr>` : '');
  const notice = '<p class="note strong">이 내용은 보낸 사람이 작성한 것으로, 머니핀다가 확인하거나 보증하지 않습니다. 내용은 링크 안에만 있고 머니핀다 서버에 저장되지 않습니다.</p>';
  if (box.dataset.type === 'slip') {
    document.title = `${String(d.ym || '')} 급여 내역서`;
    box.innerHTML = `<p class="kicker">${esc(d.biz)}</p><h1>${esc(d.ym)} 급여 내역서</h1><p class="lead">${esc(d.name)} 님 · ${KIND[d.kind] || ''}${d.pay_date ? ` · 지급일 ${esc(d.pay_date)}` : ''}</p>
<table class="ledger"><tbody>${line('지급 총액', d.gross)}${line('비과세 포함액', d.nontax)}${line('국민연금', d.pension)}${line('건강보험', d.health)}${line('장기요양보험', d.care)}${line('고용보험', d.employment)}${line('소득세', d.incomeTax)}${line('지방소득세', d.localTax)}${line('공제 합계', d.deduct)}<tr class="sum"><th>실수령액</th><td>${won(d.net)}원</td></tr></tbody></table>${notice}<p class="cta noprint"><button class="btn ghost" data-print>인쇄하기</button></p>`;
    box.querySelector('[data-print]').addEventListener('click', () => window.print());
    return;
  }
  box.innerHTML = `<p class="kicker">입금 요청</p><h1>${esc(d.biz || '거래처')}에서 보낸 청구입니다</h1>
<table class="ledger"><tbody>${text('받는 분', d.partner_name)}${text('내용', d.memo)}${text('입금 기한', d.due)}<tr><th>입금 계좌</th><td>${esc(d.bank)} ${esc(d.account)}<br>${esc(d.holder)}</td></tr><tr class="sum"><th>청구 금액</th><td>${won(d.amount)}원</td></tr></tbody></table>${notice}<p class="fine">머니핀다는 결제를 중개하지 않습니다. 입금 전에 보낸 사람이 맞는지 꼭 확인해 주세요.</p>`;
}

function billCalc(form) {
  moneyInputs(form);
  const draw = () => {
    const n = num(form.amount.value);
    const supply = form.mode.value === 'total' ? Math.round(n / 1.1) : n;
    const vat = form.mode.value === 'total' ? n - supply : Math.floor(n / 10);
    form.querySelector('[data-out=supply]').textContent = `${won(supply)}원`;
    form.querySelector('[data-out=vat]').textContent = `${won(vat)}원`;
    form.querySelector('[data-out=total]').textContent = `${won(supply + vat)}원`;
  };
  form.addEventListener('input', draw);
  form.addEventListener('submit', e => e.preventDefault());
}

function reportWidget(form) {
  const out = form.parentElement.querySelector('[data-result]');
  const list = form.querySelector('#upjong-list');
  let upjongs = [];
  let busy = false;
  const fillSgg = async sido => {
    form.sgg.innerHTML = '<option value="">시군구 선택</option>';
    if (!sido) return;
    const d = await post('/api/areas', { sido });
    form.sgg.innerHTML += (d.items || []).sort((a, b) => a.name.localeCompare(b.name, 'ko')).map(a => `<option value="${esc(a.code)}">${esc(a.name)}</option>`).join('');
  };
  const run = async () => {
    const name = form.find.value.trim();
    const u = upjongs.find(x => x.name === name) || upjongs.filter(x => x.name.includes(name)).sort((a, b) => a.name.length - b.name.length)[0];
    if (!u) { out.innerHTML = '<p class="bad">목록에 있는 업종을 골라 주세요.</p>'; return; }
    form.find.value = u.name;
    busy = true;
    out.innerHTML = '<div class="progress" role="status"><p><strong>상권 데이터를 집계하고 있습니다</strong> <span data-pct>0%</span></p><div class="bar"><i style="width:0"></i></div><small>처음 보는 조합은 20초쯤 걸립니다. 페이지를 닫지 말고 잠시만 기다려 주세요.</small></div>';
    // 서버 진행률을 받지 않으므로 경과 시간으로 추정하고, 끝나기 전에는 95%를 넘기지 않는다.
    const started = Date.now();
    const tick = setInterval(() => {
      const pct = Math.round(95 * (1 - Math.exp((started - Date.now()) / 8000)));
      out.querySelector('.progress i').style.width = pct + '%';
      out.querySelector('[data-pct]').textContent = pct + '%';
    }, 200);
    const done = () => { clearInterval(tick); busy = false; };
    try {
      const d = await post('/api/report', { sgg: form.sgg.value, upjong: u.code }).finally(done);
      if (d.keyMissing) { out.innerHTML = '<p class="bad">상가 정보 연결을 준비하고 있습니다.</p>'; return; }
      if (!d.target) { out.innerHTML = `<p>${esc(d.area)}에서 집계된 ${esc(u.name)} 상가가 없습니다.</p>`; return; }
      const bars = (rows, mark) => { const max = Math.max(...rows.map(r => r.count), 1); return `<ul class="bars">${rows.map(r => `<li><div class="bar-head"><strong>${esc(r.name)}${mark && r.name === mark ? ' (선택)' : ''}</strong><span>${won(r.count)}곳</span></div><div class="bar"><i style="width:${Math.max(2, Math.round(r.count / max * 100))}%"></i></div></li>`).join('')}</ul>`; };
      const gap = d.per10k / d.peerPer10k;
      const verdict = !d.per10k ? '' : `<p class="verdict">주민 1만 명당 <strong>${d.per10k}곳</strong>으로, 비교한 지역 평균 ${d.peerPer10k}곳${gap > 1.1 ? '보다 많은' : gap < 0.9 ? '보다 적은' : '과 비슷한'} 편입니다.</p>`;
      const perBars = rows => { const max = Math.max(...rows.map(r => r.per10k), 1); return `<ul class="bars">${rows.map(r => `<li><div class="bar-head"><strong>${esc(r.name)}${r.name === d.area ? ' (선택)' : ''}</strong><span>${r.per10k}곳</span></div><div class="bar"><i style="width:${Math.max(2, Math.round(r.per10k / max * 100))}%"></i></div></li>`).join('')}</ul>`; };
      out.innerHTML = `<p class="kicker">우리 동네 업종 리포트</p><p class="big">${esc(d.area)} ${esc(u.name)} ${won(d.target)}곳</p>${verdict}
<p class="cta noprint"><button type="button" class="btn small" data-pdf>PDF로 저장</button><button type="button" class="btn small ghost" data-csv>CSV 다운로드</button></p>
<table class="ledger"><tbody>${d.pop ? `<tr><th>주민 수</th><td>${won(d.pop)}명</td></tr><tr><th>주민 1만 명당 가게</th><td>${d.per10k}곳</td></tr><tr><th>인구 대비 순위</th><td>${d.perOf}곳 중 ${d.perRank}위</td></tr>` : ''}<tr><th>${esc(d.area)} 전체 상가</th><td>${won(d.all)}곳</td></tr><tr><th>이 업종 비중</th><td>${(d.target / d.all * 100).toFixed(1)}%</td></tr><tr><th>같은 시도 안 순위</th><td>${d.compare.length}곳 중 ${d.rank}위</td></tr></tbody></table>
<h3 class="pop">행정동별 분포${d.counted < d.target ? ` <small>(${won(d.counted)}곳 기준)</small>` : ''}</h3>${bars(d.dongs.slice(0, 12))}
<h3 class="pop">같은 시도 시군구 비교${d.compare.length < d.peersTotal ? ` <small>(${d.peersTotal}곳 중 ${d.compare.length}곳만 비교)</small>` : ""}</h3>${bars(d.compare.slice(0, 12), d.area)}
<h3 class="pop">주민 1만 명당 가게 수 비교</h3>${perBars(d.compare.filter(c => c.pop).sort((a, b) => b.per10k - a.per10k).slice(0, 12))}
<p class="fine">출처: 소상공인시장진흥공단 상가 정보, 행정안전부 주민등록 인구(${esc(d.popMonth)}, 외국인 제외). 상주인구 기준이라 유동인구가 많은 지역은 수치가 높게 나옵니다. 머니핀다 money.pinda.kr</p>`;
      out.querySelector('[data-pdf]').addEventListener('click', () => {
        document.body.classList.add('printing');
        addEventListener('afterprint', () => document.body.classList.remove('printing'), { once: true });
        print();
      });
      out.querySelector('[data-csv]').addEventListener('click', () => {
        // 엑셀이 셀 값을 수식으로 실행하지 않게 막고, 한글이 깨지지 않게 BOM을 붙인다.
        const cell = v => { const s = String(v ?? ''); return `"${(/^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`; };
        const lines = [['구분', '지역', '가게 수', '주민 수', '주민 1만 명당'], ...d.compare.map(c => ['시군구', c.name, c.count, c.pop || '', c.per10k ?? '']), ...d.dongs.map(x => ['행정동', x.name, x.count, '', ''])];
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.map(l => l.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
        a.download = `${d.area} ${u.name} 업종 리포트.csv`;
        a.click();
        URL.revokeObjectURL(a.href);
      });
    } catch (err) { out.innerHTML = `<p class="bad">${esc(err.message)}</p>`; }
  };
  form.sido.addEventListener('change', () => fillSgg(form.sido.value).catch(e => { out.innerHTML = `<p class="bad">${esc(e.message)}</p>`; }));
  form.addEventListener('submit', e => { e.preventDefault(); if (!busy) run(); });
  form.parentElement.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', async () => {
    if (busy) return;
    const [sido, sgg, name] = b.dataset.pick.split('|');
    form.sido.value = sido;
    try { await fillSgg(sido); form.sgg.value = sgg; form.find.value = name; await run(); } catch (e) { out.innerHTML = `<p class="bad">${esc(e.message)}</p>`; }
  }));
  (async () => {
    const [a, u] = await Promise.all([post('/api/areas', {}), post('/api/upjong', {})]);
    if (a.keyMissing) { out.innerHTML = '<p class="bad">상가 정보 연결을 준비하고 있습니다.</p>'; return; }
    form.sido.innerHTML = '<option value="">시도 선택</option>' + a.items.sort((x, y) => x.name.localeCompare(y.name, 'ko')).map(x => `<option value="${esc(x.code)}">${esc(x.name)}</option>`).join('');
    upjongs = u.items || [];
    list.innerHTML = upjongs.map(x => `<option value="${esc(x.name)}">${esc(x.group)}</option>`).join('');
  })().catch(e => { out.innerHTML = `<p class="bad">${esc(e.message)}</p>`; });
}

function search(form) {
  form.addEventListener('submit', e => {
    e.preventDefault();
    const q = form.q.value.trim(), digits = q.replace(/[-\s]/g, '');
    location.href = /^\d+$/.test(digits) ? `/lookup#${digits.slice(0, 10)}` : `/biz#${encodeURIComponent(q)}`;
  });
  const el = document.querySelector('[data-typed]');
  if (!el || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const words = el.dataset.typed.split('|');
  let w = 0, n = words[0].length, back = false, hold = 16;
  setInterval(() => {
    if (hold-- > 0) return;
    n += back ? -1 : 1;
    el.textContent = words[w].slice(0, n);
    if (!back && n === words[w].length) { back = true; hold = 16; }
    else if (back && n === 0) { back = false; w = (w + 1) % words.length; }
  }, 110);
}

const BIZ_ICON = { I2: '🍚', G2: '🛍️', S2: '🛠️', N1: '🧹', M1: '📐', L1: '🏢', P1: '📚', Q1: '🩺', R1: '⚽', I1: '🛏️' };
function biz(form) {
  const box = form.parentElement, out = box.querySelector('[data-result]'), cats = box.querySelectorAll('[data-cat]');
  let upjongs = [], filter = null, page = 1, seq = 0;
  const area = () => form.sgg.value || form.sido.value;
  const fail = e => { out.innerHTML = `<p class="bad">${esc(e.message)}</p>`; };
  const card = s => `<a class="biz-card" target="_blank" rel="noopener" href="https://map.naver.com/p/search/${esc(encodeURIComponent(`${s.name} ${s.addr}`))}">${s.lcode === 'S2' && s.scode ? `<span class="biz-thumb"><img src="/biz-img/${esc(s.scode)}.webp" alt="" loading="lazy" width="480" height="480"><em>AI 생성 업종 이미지</em></span>` : `<span class="biz-thumb" aria-hidden="true">${BIZ_ICON[s.lcode] || '🏪'}</span>`}<strong>${esc(s.name)}${s.branch ? ` ${esc(s.branch)}` : ''}</strong><small>${esc(s.cat)}</small><small>${esc(s.addr)}</small></a>`;
  const areaName = () => [form.sido, form.sgg].filter(s => s.value).map(s => s.selectedOptions[0].text).join(' ');
  const mark = () => cats.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cat === filter?.lcode)));
  const rows = async () => {
    filter = null; mark();
    const id = ++seq;
    out.innerHTML = '<p>가게를 불러오는 중입니다. 처음 보는 지역은 몇 초 걸립니다.</p>';
    const d = await post('/api/bizrows', { area: area() });
    if (id !== seq) return;
    if (d.keyMissing) { out.innerHTML = '<p class="bad">상가 정보 연결을 준비하고 있습니다.</p>'; return; }
    out.innerHTML = d.rows.filter(r => r.items.length).map(r => `<section class="biz-row"><h2>${esc(r.title)}</h2><div class="biz-scroll" tabindex="0">${r.items.map(card).join('')}</div></section>`).join('') || '<p>이 지역에 집계된 가게가 없습니다.</p>';
  };
  const list = async more => {
    page = more ? page + 1 : 1; mark();
    const id = ++seq;
    if (!more) out.innerHTML = '<p>가게를 불러오는 중입니다.</p>';
    const d = await post('/api/biz', { area: area(), ...filter, page });
    if (id !== seq) return;
    if (d.keyMissing) { out.innerHTML = '<p class="bad">상가 정보 연결을 준비하고 있습니다.</p>'; return; }
    if (!more) out.innerHTML = `<h2>${esc(areaName())} ${esc(filter.label)} <small>${won(d.total)}곳</small></h2><div class="biz-grid"></div><p class="cta"><button type="button" class="btn ghost" data-more>더 보기</button></p>`;
    if (!d.items.length && !more) { out.innerHTML = `<p>${esc(areaName())}에 집계된 ${esc(filter.label)} 가게가 없습니다.</p>`; return; }
    out.querySelector('.biz-grid').insertAdjacentHTML('beforeend', d.items.map(card).join(''));
    if (page * 24 >= d.total || page >= 50) out.querySelector('[data-more]').remove();
  };
  const refresh = () => (filter ? list() : rows()).catch(fail);
  const fillSgg = async sido => {
    form.sgg.innerHTML = '<option value="">시군구</option>';
    if (!sido) return;
    const d = await post('/api/areas', { sido });
    form.sgg.innerHTML += (d.items || []).sort((a, b) => a.name.localeCompare(b.name, 'ko')).map(a => `<option value="${esc(a.code)}">${esc(a.name)}</option>`).join('');
  };
  const find = name => {
    const u = upjongs.find(x => x.name === name) || upjongs.filter(x => x.name.includes(name)).sort((a, b) => a.name.length - b.name.length)[0];
    if (!u) { out.innerHTML = '<p class="bad">목록에 있는 업종을 입력해 주세요.</p>'; return; }
    form.find.value = u.name;
    filter = { scode: u.code, label: u.name };
    refresh();
  };
  form.addEventListener('submit', e => { e.preventDefault(); const name = form.find.value.trim(); if (name) find(name); else rows().catch(fail); });
  form.sido.addEventListener('change', () => { if (form.sido.value) fillSgg(form.sido.value).then(refresh).catch(fail); });
  form.sgg.addEventListener('change', () => { if (area()) refresh(); });
  cats.forEach(b => b.addEventListener('click', () => { form.find.value = ''; filter = { lcode: b.dataset.cat, label: b.lastChild.textContent }; refresh(); }));
  out.addEventListener('click', e => { if (e.target.closest('[data-more]')) list(true).catch(fail); });
  (async () => {
    const [a, u] = await Promise.all([post('/api/areas', {}), post('/api/upjong', {})]);
    if (a.keyMissing) { out.innerHTML = '<p class="bad">상가 정보 연결을 준비하고 있습니다.</p>'; return; }
    form.sido.innerHTML = '<option value="">광역</option>' + a.items.sort((x, y) => x.name.localeCompare(y.name, 'ko')).map(x => `<option value="${esc(x.code)}">${esc(x.name)}</option>`).join('');
    upjongs = u.items || [];
    form.querySelector('datalist').innerHTML = upjongs.map(x => `<option value="${esc(x.name)}">${esc(x.group)}</option>`).join('');
    form.sido.value = '11';
    await fillSgg('11');
    form.sgg.value = '11680';
    const q = decodeURIComponent(location.hash.slice(1));
    if (q) { form.find.value = q; find(q); } else await rows();
  })().catch(fail);
}

const WIDGETS = { search, biz, 'vat-mini': vatMini, 'bill-calc': billCalc, report: reportWidget, pay, lookup, stores, share };
document.querySelectorAll('[data-widget]').forEach(f => WIDGETS[f.dataset.widget](f));

// 쿠팡 공식 iframe 태그와 같은 주소다. 자리 폭에 맞는 크기로 넣는다.
document.querySelectorAll('[data-cp]').forEach(box => {
  const [w, h] = box.clientWidth >= 680 ? [680, 140] : [320, 250];
  const f = document.createElement('iframe');
  f.src = `https://ads-partners.coupang.com/widgets.html?id=${box.dataset.cp}&template=carousel&trackingCode=AF8819972&subId=&width=${w}&height=${h}&tsource=`;
  f.width = w; f.height = h; f.title = '쿠팡 상품 배너'; f.loading = 'lazy'; f.referrerPolicy = 'unsafe-url'; f.scrolling = 'no';
  box.append(f);
});
