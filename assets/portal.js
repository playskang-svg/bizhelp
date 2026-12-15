// 비즈헬프 포털 스크립트 — 모든 페이지에서 로드 (scripts/build-portal.mjs 가 dist/js/portal.js 로 복사)
// 화면 골격은 src/templates.mjs 가 그리고, 여기서는 data-bh-* 요소만 채운다. 의존성 없음.
(function () {
  'use strict';
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const digits = (s) => String(s == null ? '' : s).replace(/\D/g, '');
  const fmtBno = (n) => { n = digits(n); return n.length === 10 ? `${n.slice(0, 3)}-${n.slice(3, 5)}-${n.slice(5)}` : n; };
  const fmtDate = (d) => (d && d.length >= 8 ? `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6, 8)}` : d && d.length === 6 ? `${d.slice(0, 4)}.${d.slice(4, 6)}` : '-');
  // 기사 링크는 모두 우리 읽기 화면(/read/)으로. s 는 뉴스 API 가 붙인 서명(정책브리핑 기사는 없음)
  const readHref = (x) => esc(`/read/?u=${encodeURIComponent(x.link)}&t=${encodeURIComponent(x.title)}${x.s ? `&s=${encodeURIComponent(x.s)}` : ''}${x.source ? `&src=${encodeURIComponent(x.source)}` : ''}`);
  const won = (n) => (n == null || isNaN(n) ? '-' : Math.round(n).toLocaleString('ko-KR'));
  const man = (n) => (n == null || isNaN(n) ? '-' : Math.round(n / 10000).toLocaleString('ko-KR'));
  const skel = (n) => Array.from({ length: n || 4 }, () => '<div class="bh-skel"></div>').join('');
  const demo = (d) => (d ? ' <span class="bh-badge demo" title="API 키를 등록하면 실데이터로 바뀝니다">샘플</span>' : '');
  const num = (v, key) => (key === 'BASE' ? Number(v).toFixed(2) : Number(v).toLocaleString('ko-KR', { maximumFractionDigits: 2 }));
  const dt = (s) => { s = String(s); return s.length === 8 ? `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6)}` : s.length === 6 ? `${s.slice(0, 4)}.${s.slice(4)}` : s; };
  const chg = (d) => {
    const cls = d > 0 ? 'up' : d < 0 ? 'down' : 'flat';
    return `<span class="bh-chg ${cls}">${d > 0 ? '▲' : d < 0 ? '▼' : '–'} ${d ? Math.abs(d).toLocaleString('ko-KR', { maximumFractionDigits: 2 }) : ''}</span>`;
  };

  function validBizNo(raw) {
    const n = digits(raw);
    if (n.length !== 10) return false;
    const w = [1, 3, 7, 1, 3, 7, 1, 3, 5];
    let s = 0;
    for (let i = 0; i < 9; i++) s += +n[i] * w[i];
    s += Math.floor((+n[8] * 5) / 10);
    return (10 - (s % 10)) % 10 === +n[9];
  }
  async function api(path, body) {
    const r = await fetch(path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : undefined);
    const j = await r.json().catch(() => ({ ok: false, error: '응답 오류' }));
    if (!j.ok) throw new Error(j.error || `HTTP ${r.status}`);
    return j;
  }
  const recent = {
    get() { try { return JSON.parse(localStorage.getItem('bh-recent-bno') || '[]'); } catch (e) { return []; } },
    add(b) { try { localStorage.setItem('bh-recent-bno', JSON.stringify([b].concat(this.get().filter((x) => x !== b)).slice(0, 6))); } catch (e) { /* 저장 불가 환경 */ } },
  };

  // ---------- 헤더: 드로어 ----------
  const drawer = $('#bh-drawer');
  if (drawer) {
    const toggle = (open) => { drawer.classList.toggle('open', open); drawer.setAttribute('aria-hidden', String(!open)); document.body.style.overflow = open ? 'hidden' : ''; };
    $$('[data-bh-open]').forEach((b) => b.addEventListener('click', () => toggle(true)));
    $$('[data-bh-close]', drawer).forEach((b) => b.addEventListener('click', () => toggle(false)));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggle(false); });
  }

  // ---------- 사업자번호 입력 폼 (헤더·사이드바·조회 페이지 공통) ----------
  const pm = location.pathname.match(/^\/biz\/(\d{10})\/?$/);
  const q = pm ? pm[1] : digits(new URLSearchParams(location.search).get('b_no'));
  // 예전 주소 /lookup/?b_no=… 는 상세 페이지로 보낸다
  if (!pm && location.pathname === '/lookup/' && validBizNo(q)) location.replace(`/biz/${q}`);
  // 모든 검색창 공통: data-by 가 bno|name|ceo 면 탭(data-bh-by)으로 고르고, auto 면 입력을 보고 정한다.
  // 탭이 있어도 사업자번호 탭에 글자를 치면 상호명으로, 상호명·대표자 탭에 숫자를 치면 사업자번호로 알아서 바꾼다.
  const FIND_PH = { bno: '사업자등록번호 10자리', name: '상호 앞부분  예) 비즈헬프', ceo: '법인 대표자 이름' };
  const hasText = (v) => /[^\d\s-]/.test(v);
  const sp0 = new URLSearchParams(location.search);
  $$('form[data-bh-find]').forEach((f) => {
    const i = f.querySelector('input'), box = f.parentElement;
    const tabs = $$('[data-bh-by]', box);
    const auto = f.dataset.by === 'auto';
    // 안내 줄: 탭 상자는 전용 줄, 사이드바는 아래 안내 줄, 헤더는 입력칸 자리표시
    const hint = $('[data-bh-find-hint]', box) || (f.classList.contains('bh-search') ? null : $('.bh-hint', box));
    const say = (m, err) => {
      if (hint) { hint.textContent = m; hint.classList.toggle('err', !!err); } else if (m) { i.value = ''; i.placeholder = m; }
      if (err) i.focus();
    };
    const setBy = (by, why) => {
      f.dataset.by = by;
      tabs.forEach((t) => { const on = t.dataset.bhBy === by; t.classList.toggle('on', on); t.setAttribute('aria-selected', String(on)); });
      i.inputMode = by === 'bno' ? 'numeric' : 'text';
      i.placeholder = FIND_PH[by];
      if (hint && $('[data-bh-find-hint]', box)) say(why || '');
    };
    tabs.forEach((t) => t.addEventListener('click', () => { i.value = ''; setBy(t.dataset.bhBy); i.focus(); }));
    // 열릴 때: 주소의 번호·검색어를 칸에 채우고 탭을 맞춘다 (뒤로 가기 때도 탭과 문구가 어긋나지 않게)
    const fill = !auto || f.classList.contains('bh-search'); // 사이드바 칸은 비워 둔다
    if (!fill) { /* 사이드바: 채우지 않음 */ } else if (location.pathname === '/search/' && sp0.get('q')) {
      if (!auto) setBy(sp0.get('by') === 'ceo' ? 'ceo' : 'name');
      i.value = sp0.get('q');
    } else if (q && (pm || location.pathname === '/lookup/')) {
      if (!auto) setBy('bno');
      i.value = fmtBno(q);
    } else if (!auto) setBy(f.dataset.by);
    i.addEventListener('input', () => {
      if (!auto) {
        if (f.dataset.by === 'bno' && hasText(i.value)) setBy('name', '글자를 입력해서 상호명 검색으로 바꿨습니다.');
        else if (f.dataset.by !== 'bno' && /^[\d\s-]{3,}$/.test(i.value)) setBy('bno', '숫자를 입력해서 사업자번호 검색으로 바꿨습니다.');
      }
      if (f.dataset.by === 'bno') i.value = fmtBno(digits(i.value).slice(0, 10));
    });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = i.value.trim(), d = digits(v);
      const by = auto ? (hasText(v) || !d ? 'name' : 'bno') : f.dataset.by;
      if (by === 'bno') {
        if (d.length !== 10) return say('사업자등록번호는 숫자 10자리입니다.', true);
        if (!validBizNo(d)) return say('유효하지 않은 번호입니다. 다시 확인해 주세요.', true);
        location.href = `/biz/${d}`;
        return;
      }
      if ([...v].length < 2) return say(auto ? '사업자번호 10자리나 상호를 두 글자 이상 입력해 주세요.' : '두 글자 이상 입력해 주세요.', true);
      location.href = `/search/?by=${by}&q=${encodeURIComponent(v)}`;
    });
  });
  $$('[data-bh-recent]').forEach((el) => {
    const rc = recent.get();
    if (rc.length) el.innerHTML = '최근 조회: ' + rc.map((b) => `<a href="/biz/${b}">${fmtBno(b)}</a>`).join(' · ');
  });

  // ---------- 바로가기 줄: 넘칠 때 스크롤 힌트·현재 메뉴 보이게·세로 휠로 가로 이동 ----------
  $$('.bh-qm-row').forEach((row) => {
    const over = () => row.scrollWidth > row.clientWidth + 2;
    const upd = () => {
      const o = over();
      row.classList.toggle('can-l', o && row.scrollLeft > 4);
      row.classList.toggle('can-r', o && row.scrollLeft + row.clientWidth < row.scrollWidth - 4);
    };
    const on = row.querySelector('a.on');
    if (on && over()) row.scrollLeft = on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2;
    upd();
    row.addEventListener('scroll', upd, { passive: true });
    addEventListener('resize', upd);
    row.addEventListener('wheel', (e) => {
      if (!over() || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      row.scrollLeft += e.deltaY;
    }, { passive: false });
  });

  // ---------- 홈: 가이드 탭 ----------
  $$('[data-bh-tab]').forEach((t) => t.addEventListener('click', () => {
    const card = t.closest('.bh-card');
    $$('[data-bh-tab]', card).forEach((x) => x.classList.toggle('on', x === t));
    $$('[data-bh-panel]', card).forEach((p) => { p.hidden = p.dataset.bhPanel !== t.dataset.bhTab; });
  }));

  // ---------- 오늘의 지표 ----------
  const indEls = $$('[data-bh-indicators]');
  if (indEls.length) {
    api('/api/indicators').then((j) => {
      indEls.forEach((el) => {
        el.innerHTML = el.dataset.bhIndicators === 'grid'
          ? j.items.map((x) => `<div class="bh-ind-box"><div class="l">${esc(x.label)}</div><div class="v">${esc(num(x.value, x.key))}<span class="u">${esc(x.unit)}</span></div>${chg(x.diff)}${x.date ? `<div class="bh-ind-d">기준 ${esc(dt(x.date))}</div>` : ''}${x.src ? `<div class="bh-ind-d">출처: ${esc(x.src)}</div>` : ''}</div>`).join('')
          : j.items.map((x) => `<a class="bh-ind-r" href="/indicators/" title="${esc(x.label)} 추이·출처 보기"><span class="l">${esc(x.label)}</span><span class="v">${esc(num(x.value, x.key))}</span><span class="u">${esc(x.unit)}</span>${chg(x.diff)}</a>`).join('');
      });
      $$('[data-bh-ind-src]').forEach((el) => { el.textContent = j.sources; });
      if (j.demo) $$('[data-bh-ind-title]').forEach((el) => el.insertAdjacentHTML('beforeend', demo(true)));
    }).catch((e) => indEls.forEach((el) => {
      if (el.dataset.bhIndicators === 'compact') { el.closest('.bh-card').hidden = true; return; }
      el.innerHTML = `<p class="bh-hint">${esc(e.message)}</p>`;
    }));
  }

  // ---------- 장바구니 물가 (/indicators/): 분류별 평년 대비 막대 + 대표 품목 표 + 많이 오른·내린 품목 ----------
  const bk = $('[data-bh-basket]');
  if (bk) {
    const sign = (v) => (v == null ? '-' : `${v > 0 ? '+' : ''}${v}%`);
    const cls = (v) => (v == null ? '' : v > 3 ? 'up' : v < -3 ? 'down' : 'flat');
    api('/api/basket').then((j) => {
      $('[data-bh-basket-day]', bk).textContent = `${j.day.replace(/-/g, '.')} 조사 · KAMIS 소매가격(전국 평균) ${j.total}개 품목을 평년(최근 5년 같은 날 평균)과 비교했습니다.`;
      const max = Math.max(10, ...j.cats.map((c) => Math.abs(c.vsAvg || 0)));
      const bars = j.cats.map((c) => {
        const w = Math.min(50, (Math.abs(c.vsAvg || 0) / max) * 50);
        return `<div class="bh-bk-row"><span class="l">${esc(c.name)}</span><span class="bar"><i class="${c.vsAvg >= 0 ? 'p' : 'n'}" style="width:${w}%"></i></span><b class="${cls(c.vsAvg)}">${sign(c.vsAvg)}</b><span class="s">오름 ${c.up} · 내림 ${c.down}</span></div>`;
      }).join('');
      const tr = (x) => `<tr><td>${esc(x.name)}<small>${x.kind && x.kind !== x.name ? `${esc(x.kind)} · ` : ""}${esc(x.unit)}</small></td><td>${won(x.price)}원</td><td class="${cls(x.vsAvg)}">${sign(x.vsAvg)}</td><td class="${cls(x.vsYear)}">${sign(x.vsYear)}</td></tr>`;
      const mv = (list) => list.map((x) => `<li><span>${esc(x.name)} <small>${x.kind !== x.name ? esc(x.kind) : ""}</small></span><b class="${cls(x.vsAvg)}">${sign(x.vsAvg)}</b></li>`).join('');
      $('[data-bh-basket-body]', bk).innerHTML = `<h3 class="bh-bk-h">분류별 평년 대비 (평균 등락률)</h3><div class="bh-bk-bars">${bars}</div>
        <div class="bh-bk-two"><div><h3 class="bh-bk-h">평년보다 많이 오른 품목</h3><ul class="bh-bk-mv">${mv(j.risers)}</ul></div><div><h3 class="bh-bk-h">평년보다 싼 품목</h3><ul class="bh-bk-mv">${mv(j.fallers)}</ul></div></div>
        <h3 class="bh-bk-h">장바구니 대표 품목</h3>
        <div class="bh-tbl"><table class="bh-bk-tbl"><thead><tr><th>품목</th><th>오늘</th><th>평년 대비</th><th>1년 전 대비</th></tr></thead><tbody>${j.basket.map(tr).join('')}</tbody></table></div>
        <p class="bh-hint">출처: ${esc(j.source)} · 하루 한 번 오후에 갱신되는 조사값입니다.</p>
        <a class="bh-btn ghost bh-bk-go" href="https://sise.pinda.kr/" target="_blank" rel="noopener">품목별 시세·추이는 시세핀다에서 ↗</a>`;
    }).catch(() => { bk.hidden = true; });
  }

  // ---------- 금·원자재 시세 (/indicators/): 최근 12개월 꺾은선 ----------
  const cm = $('[data-bh-commod]');
  if (cm) {
    const spark = (s) => {
      if (!s || s.length < 2) return '';
      const vs = s.map((p) => p.v), lo = Math.min(...vs), hi = Math.max(...vs), r = hi - lo || 1;
      const pts = s.map((p, i) => `${(i / (s.length - 1)) * 100},${28 - ((p.v - lo) / r) * 26}`).join(' ');
      return `<svg class="bh-spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
    };
    const ym = (t) => (t && t.length === 6 ? `${t.slice(0, 4)}.${t.slice(4)}` : fmtDate(t));
    const box = (x) => `<div class="bh-ind-box bh-cm-box"><div class="l">${esc(x.label)}</div><div class="v">${esc(num(x.value))}<span class="u">${esc(x.unit)}</span></div>${x.diffPct != null ? `<span class="bh-chg ${x.diffPct > 0 ? 'up' : x.diffPct < 0 ? 'down' : 'flat'}">${x.diffPct > 0 ? '▲' : x.diffPct < 0 ? '▼' : '–'} ${Math.abs(x.diffPct)}%</span>` : ''}${spark(x.series)}<div class="d">${esc(ym(x.date))}${x.date && x.date.length === 6 ? ' 월평균' : ''}</div></div>`;
    api('/api/commodities').then((j) => {
      $('[data-bh-commod-body]', cm).innerHTML = `<div class="bh-ind-grid">${[j.krxGold, ...j.items].filter(Boolean).map(box).join('')}</div>`;
      $('[data-bh-commod-src]', cm).textContent = `${j.sources}. 국제 원자재는 한 달에 한 번 갱신되는 월평균값이며, 은(銀) 시세는 무료 공공 자료가 없어 넣지 않았습니다.`;
    }).catch(() => { cm.hidden = true; });
  }

  // 뉴스픽 파트너스 제휴 기사 (data/newspic.mjs → /newspic.json, psaksg 계정 링크). 실패하면 빈 목록
  let picPromise;
  const loadNewspic = () => (picPromise = picPromise || fetch('/newspic.json').then((r) => (r.ok ? r.json() : [])).catch(() => []));

  // ---------- 주제별 뉴스 상자 (홈): 썸네일 n개 + 제목 목록, 원문 언론사로 이동 ----------
  // 'pic' 상자는 뉴스픽 경제·이슈 기사만, 다른 상자는 목록 사이에 뉴스픽 기사 2건을 상자마다 다르게 끼운다

  // ---------- 오늘의 트렌드 (메인 [data-mag-trend]) : /api/research/trend-public?genre= ----------
  $$('[data-mag-trend]').forEach((box) => {
    const list = box.querySelector('[data-trend-list]');
    const tabs = [...box.querySelectorAll('[data-genre]')];
    const cache = {};
    const show = (genre) => {
      tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.genre === genre)));
      const draw = (j) => {
        const items = (j && j.items) || [];
        if (!items.length) { list.innerHTML = '<li class="mz-trend-empty">이 분야 트렌드를 정리하고 있습니다. 잠시 후 다시 확인해 주세요.</li>'; return; }
        list.innerHTML = items.slice(0, 8).map((x, i) => `<li><a href="${esc(x.href || '/mag/' + genre + '/')}"><b>${i + 1}</b><span class="k">${esc(x.keyword)}</span>${x.change != null ? `<span class="c ${x.change > 0 ? 'up' : x.change < 0 ? 'down' : ''}">${x.change > 0 ? '▲' : x.change < 0 ? '▼' : ''}${esc(Math.abs(x.change))}%</span>` : ''}${x.note ? `<small>${esc(x.note)}</small>` : ''}</a></li>`).join('');
      };
      if (cache[genre]) return draw(cache[genre]);
      fetch('/api/research/trend-public?genre=' + encodeURIComponent(genre)).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((j) => { cache[genre] = j; draw(j); });
    };
    tabs.forEach((t) => t.addEventListener('click', () => show(t.dataset.genre)));
    if (tabs[0]) show(tabs[0].dataset.genre);
  });
  $$('[data-bh-newsbox]').forEach((box, bi) => {
    const n = box.dataset.n === '0' ? 0 : (+box.dataset.n || 2); // 0 이면 사진 없이 제목만
    const key = box.dataset.bhNewsbox;
    const src = (k) => (k === 'pic' ? loadNewspic().then((items) => { if (!items.length) throw new Error('none'); return { items }; })
      : api(k.startsWith('policy:') ? `/api/policy?dept=${k.slice(7)}` : `/api/news?topic=${k}&v=2`));
    const keys = key.split(',');
    // 여러 분류를 합칠 때는 분류별로 번갈아 한 건씩 섞고 제목 중복은 뺀다
    (keys.length < 2 ? src(key) : Promise.allSettled(keys.map(src)).then((rs) => {
      const lists = rs.filter((r) => r.status === 'fulfilled').map((r) => r.value.items);
      if (!lists.length) throw new Error('empty');
      const seen = new Set(), items = [];
      for (let i = 0; lists.some((l) => i < l.length); i++) lists.forEach((l) => { if (l[i] && !seen.has(l[i].title)) { seen.add(l[i].title); items.push(l[i]); } });
      return { items };
    })).then(async (j) => {
      const withImg = j.items.filter((x) => x.image).slice(0, n);
      // 사진 기사가 모자라면 data-fill 분류(정책↔사업자 뉴스)에서 사진 있는 기사를 끌어와 빈칸을 채운다
      if (withImg.length < n && box.dataset.fill) {
        const more = await src(box.dataset.fill).then((f) => f.items, () => []);
        const seen = new Set(j.items.map((x) => x.title));
        withImg.push(...more.filter((x) => x.image && !seen.has(x.title)).slice(0, n - withImg.length));
      }
      const rest = j.items.filter((x) => !withImg.includes(x)).slice(0, box.dataset.stack ? 5 : 8);
      // 정책브리핑·언론 기사는 우리 틀(/read/) 안에서, 뉴스픽 제휴 기사만 sponsored 새 창
      const go = (x) => (x.partner ? `href="${esc(x.link)}" target="_blank" rel="noopener sponsored"` : `href="${readHref(x)}"`);
      const tag = (x) => (x.partner ? `<span class="bh-badge">${x.cat === 'econ' ? '경제' : '이슈'}</span> ` : '');
      box.innerHTML = `<div class="bh-nw${box.dataset.stack ? ' stack' : ''}"><div class="bh-nw-th">${withImg.map((x) => `<a class="th" ${go(x)}><img src="${esc(x.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'" /><span>${esc(x.title)}</span><small>${esc(x.source)}${x.date ? ' · ' + esc(x.date) : ''}</small></a>`).join('')}</div>
        <ul class="bh-list">${rest.map((x) => `<li><a ${go(x)}><span class="t">${tag(x)}${esc(x.title)}</span><span class="d">${esc(x.source)}</span></a></li>`).join('')}</ul></div>${keys.some((k) => k.startsWith('policy:')) ? '<p class="bh-hint">출처: 정책브리핑(korea.kr). 사진·글의 권리는 원 게시처에 있습니다.</p>' : ''}${[...withImg, ...rest].some((x) => x.partner) ? '<p class="bh-hint">경제·이슈 표시 기사는 뉴스픽 파트너스 제휴 링크이며, 읽으면 비즈헬프가 일정 수수료를 받을 수 있습니다.</p>' : ''}`;
    }).catch(() => {
      const card = box.closest('.bh-card');
      if (box.dataset.bhPanel) { // 탭 안이면 그 탭만 빼고 다음 탭을 연다
        const tab = $(`[data-bh-tab="${box.dataset.bhPanel}"]`, card), next = tab && tab.nextElementSibling;
        if (tab) tab.remove(); box.remove();
        if (next && tab.classList.contains('on')) next.click();
      } else card.hidden = true;
    });
  });

  // ---------- 사업자 뉴스 모아 보기 (/news/): 분류별로 불러와 카드·분류별 막대를 채운다 ----------
  const np = $('[data-bh-newspage]');
  if (np) {
    const cats = np.dataset.bhNewspage.split(',');
    const grid = $('[data-bh-ngrid]', np);
    const q = new URLSearchParams(location.search).has('demo') ? '&demo=1' : '';
    const label = (k) => { const t = $(`.bh-tab[data-bh-nc="${k}"]`, np); return t ? t.textContent : ''; };
    let all = [];
    const show = (k) => {
      $$('[data-bh-nc]').forEach((x) => x.classList.toggle('on', x.dataset.bhNc === k && x.classList.contains('bh-tab')));
      const list = k === 'all' ? all : all.filter((x) => x.cat === k);
      grid.innerHTML = list.map((x) => `<a class="bh-ncard" ${x.partner ? `href="${esc(x.link)}" target="_blank" rel="noopener sponsored"` : `href="${readHref(x)}"`}>
        <span class="im">${x.image ? `<img src="${esc(x.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(document.createTextNode('${esc(x.source)}'))" />` : esc(x.source)}</span>
        <span class="c">${esc(label(x.cat))}</span><b>${esc(x.title)}</b><small>${esc(x.source)}</small></a>`).join('') || '<p class="bh-hint">기사가 없습니다.</p>';
      if (k !== 'all' || location.search.includes('c=')) history.replaceState(null, '', k === 'all' ? location.pathname : `?c=${k}`);
    };
    $$('[data-bh-nc]').forEach((b) => b.addEventListener('click', () => show(b.dataset.bhNc)));
    const picCats = (np.dataset.bhNewspic || '').split(',').filter(Boolean);
    Promise.allSettled([...cats.map((k) => api(`/api/news?topic=${k}&v=2${q}`)), loadNewspic()]).then((rs) => {
      const seen = new Set();
      rs.slice(0, cats.length).forEach((r, i) => {
        const items = r.status === 'fulfilled' ? r.value.items : [];
        // 같은 기사가 여러 분류에 걸리면 앞 분류에만 둔다
        items.forEach((x) => { if (!seen.has(x.title)) { seen.add(x.title); all.push(Object.assign({ cat: cats[i] }, x)); } });
      });
      all.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));
      // 뉴스픽 경제·이슈 기사는 날짜순 대신 두 칸마다 하나씩 끼워 넣는다
      const pics = rs[cats.length].status === 'fulfilled' ? rs[cats.length].value : [];
      pics.forEach((x, i) => all.splice(Math.min(1 + i * 3, all.length), 0, x));
      cats.push(...picCats.filter((k) => pics.some((x) => x.cat === k)));
      if (!all.length) {
        const r = rs.find((x) => x.status === 'rejected');
        grid.innerHTML = `<p class="bh-hint">${esc(r ? r.reason.message : '기사가 없습니다.')}</p>`;
        $('[data-bh-nstats]').hidden = true;
        return;
      }
      const max =Math.max(...cats.map((k) => all.filter((x) => x.cat === k).length), 1);
      cats.forEach((k) => {
        const n = all.filter((x) => x.cat === k).length;
        $(`[data-bh-ncount="${k}"]`).textContent = n;
        $(`[data-bh-nbar="${k}"]`).style.width = `${(n / max) * 100}%`;
      });
      $('[data-bh-ntotal]').textContent = all.length;
      const c = new URLSearchParams(location.search).get('c');
      show(cats.includes(c) ? c : 'all');
    });
  }

  // ---------- 기사 읽기 (/read/?u=원문&t=제목) ----------
  // 원문 확인(/api/read)이 액자 허용이면 iframe, 막혀 있으면 '원문 기사 열기' 버튼. 공유는 이 화면 주소.
  const rd = $('[data-bh-read]');
  if (rd) {
    const sp = new URLSearchParams(location.search);
    const u = sp.get('u') || '';
    const title = (sp.get('t') || '').slice(0, 120) || '기사 읽기';
    const frame = $('[data-bh-read-frame]', rd), origin = $('[data-bh-read-origin]', rd), blocked = $('[data-bh-read-blocked]', rd);
    $('[data-bh-read-title]', rd).textContent = title;
    document.title = `${title} | 비즈헬프`;
    const fail = (msg) => { frame.remove(); origin.remove(); blocked.hidden = false; blocked.innerHTML = `<p>${esc(msg)}</p><a class="bh-btn" href="/news/">사업자 뉴스 보기</a>`; };
    api(`/api/read?v=2&u=${encodeURIComponent(u)}&s=${encodeURIComponent(sp.get('s') || '')}`).then((j) => {
      $('[data-bh-read-src]', rd).textContent = sp.get('src') || j.host;
      origin.href = u;
      if (j.frame) { frame.src = u; return; }
      // 액자가 막힌 언론사: 그 언론사가 공유용으로 공개한 제목·요약·대표사진 미리보기 + 원문 버튼
      frame.remove();
      blocked.hidden = false;
      const og = j.og || {};
      $('[data-bh-read-host]', rd).textContent = sp.get('src') || j.host;
      $('[data-bh-og="title"]', rd).textContent = og.title || title;
      $('[data-bh-og="desc"]', rd).textContent = og.desc || '';
      if (og.image) { const im = $('[data-bh-og="image"]', rd); im.src = og.image; im.hidden = false; im.onerror = () => { im.hidden = true; }; }
      $('[data-bh-read-go]', rd).href = u;
    }).catch((e) => fail(e.message));
    const here = location.href, enc = encodeURIComponent;
    $('[data-bh-share="fb"]', rd).href = `https://www.facebook.com/sharer/sharer.php?u=${enc(here)}`;
    $('[data-bh-share="x"]', rd).href = `https://twitter.com/intent/tweet?url=${enc(here)}&text=${enc(title)}`;
    const nb = $('[data-bh-share="native"]', rd); if (!navigator.share) nb.remove();
    else nb.addEventListener('click', () => navigator.share({ title, url: here }).catch(() => {}));
    const cp = $('[data-bh-share="copy"]', rd), done = $('[data-bh-read-copied]', rd);
    cp.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(here); done.hidden = false; setTimeout(() => { done.hidden = true; }, 1800); } catch (e) { prompt('링크를 복사하세요', here); }
    });
    // 넓게 보기: 헤더·띠를 접고 액자를 화면 가득. 이 사람이 고른 상태는 다음 기사에도 이어진다
    const wb = $('[data-bh-read-wide]', rd);
    const wide = (on) => {
      document.body.classList.toggle('bh-read-wide', on);
      wb.setAttribute('aria-pressed', String(on)); wb.title = on ? '원래 크기로' : '넓게 보기'; wb.setAttribute('aria-label', wb.title);
      try { localStorage.setItem('bh-read-wide', on ? '1' : ''); } catch (e) { /* 저장 불가 환경 */ }
    };
    let w0 = false; try { w0 = localStorage.getItem('bh-read-wide') === '1'; } catch (e) { /* 저장 불가 환경 */ }
    wide(w0);
    wb.addEventListener('click', () => wide(!document.body.classList.contains('bh-read-wide')));
    const back = $('[data-bh-read-back]', rd);
    back.addEventListener('click', (e) => { if (history.length > 1 && document.referrer.startsWith(location.origin)) { e.preventDefault(); history.back(); } });
  }

  // ---------- 사업자 소식 ----------
  const newsEl = $('[data-bh-news]');
  if (newsEl) {
    const rel = (s) => { const d = new Date(s); if (isNaN(d)) return ''; const m = Math.round((Date.now() - d) / 60000); return m < 60 ? `${Math.max(m, 1)}분 전` : m < 1440 ? `${Math.round(m / 60)}시간 전` : `${d.getMonth() + 1}.${d.getDate()}`; };
    Promise.all([api('/api/news?v=2'), loadNewspic()]).then(([j, pics]) => {
      if (j.demo) $('[data-bh-news-title]').insertAdjacentHTML('beforeend', demo(true));
      // 사업자 소식 6건 사이에 뉴스픽 경제·이슈 기사 3건을 하나 걸러 끼운다
      const list = j.items.slice(0, 6);
      pics.slice(0, 3).forEach((x, i) => list.splice(Math.min(1 + i * 3, list.length), 0, x));
      newsEl.innerHTML = list.map((n) => `<li><a ${n.partner ? `href="${esc(n.link)}" target="_blank" rel="noopener sponsored"` : `href="${readHref(n)}"`}><span class="t">${n.partner ? `<span class="bh-badge">${n.cat === 'econ' ? '경제' : '이슈'}</span> ` : ''}${esc(n.title)}</span><span class="d">${rel(n.pubDate)}</span></a></li>`).join('') || '<li class="bh-hint">소식이 없습니다</li>';
    }).catch(() => {
      // 뉴스 키가 없으면: 홈 소식 카드는 뉴스 탭만 빼고 다음 탭을 연다, 다른 곳은 카드째 숨긴다
      const card = newsEl.closest('.bh-card'), tab = $('[data-bh-tab="news"]', card), next = tab && tab.nextElementSibling;
      if (!next) { card.hidden = true; return; }
      tab.remove(); newsEl.closest('[data-bh-panel]').remove(); next.click();
    });
  }

  // ---------- 세금 신고 D-day (법정 기한) ----------
  const ddEl = $('[data-bh-dday]');
  if (ddEl) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const list = [];
    for (let y = today.getFullYear(); y <= today.getFullYear() + 1; y++) {
      for (let m = 0; m < 12; m++) list.push([new Date(y, m, 10), '원천세 신고·납부', '매월']);
      list.push([new Date(y, 0, 25), '부가세 확정신고', '2기 · 개인/법인'], [new Date(y, 3, 25), '부가세 예정신고', '1기 · 법인'],
        [new Date(y, 6, 25), '부가세 확정신고', '1기 · 개인/법인'], [new Date(y, 9, 25), '부가세 예정신고', '2기 · 법인'],
        [new Date(y, 4, 31), '종합소득세 신고', '개인사업자'], [new Date(y, 2, 31), '법인세 신고', '12월 결산법인'],
        [new Date(y, 1, 10), '사업장현황신고', '개인 면세사업자']);
    }
    const seen = new Set();
    ddEl.innerHTML = list.filter((x) => x[0] >= today).sort((a, b) => a[0] - b[0])
      .filter((x) => (seen.has(x[1]) ? false : seen.add(x[1]))).slice(0, 4)
      .map(([d, t, s]) => { const n = Math.round((d - today) / 86400000); return `<div class="bh-dd"><span class="n${n <= 7 ? ' soon' : ''}">${n === 0 ? 'D-DAY' : 'D-' + n}</span><span class="t">${t}<br /><span class="d">${d.getMonth() + 1}.${d.getDate()} · ${s}</span></span></div>`; }).join('');
  }

  // ---------- 사업자 상세: 요약·세금계산서·번호 구조·신고 일정 (국세청 상태와 번호 규칙으로 계산) ----------
  function fillExtra(r) {
    const set = (k, h) => { const el = $(`[data-bh-x="${k}"]`); if (el) el.innerHTML = h; };
    const st = r.statusCode;
    const tax = r.taxType || '';
    const exempt = /면세/.test(tax) || /면세/.test(r.kind || '');
    const corp = /법인/.test(r.kind || '');
    const stateTxt = st === 'active' ? '국세청 기준 계속사업자입니다' : st === 'suspended' ? '국세청 기준 휴업 중입니다'
      : st === 'closed' ? `국세청 기준 폐업한 사업자입니다${r.closedAt ? ` (폐업일 ${fmtDate(r.closedAt)})` : ''}` : '국세청에 등록되지 않은 번호입니다';
    set('summary', `${esc(stateTxt)}.${tax && st !== 'unregistered' ? ` 과세유형은 ${esc(tax)}입니다.` : ''}`);
    let inv = ['판단 불가', '상태를 확인할 수 없습니다.'];
    if (st === 'closed') inv = ['받지 않는 편이 안전합니다', '폐업한 사업자가 발행한 세금계산서는 매입세액 공제에서 문제가 될 수 있습니다.'];
    else if (st === 'unregistered') inv = ['받을 수 없습니다', '등록되지 않은 번호로는 세금계산서를 받을 수 없습니다.'];
    else if (exempt) inv = ['계산서 대상입니다', '면세사업자는 세금계산서 대신 계산서를 발급합니다.'];
    else if (/간이/.test(tax)) inv = ['조건에 따라 받을 수 있습니다', '간이과세자는 직전 연도 공급대가가 4,800만원 이상이면 세금계산서를 발급합니다. 거래 직전 과세유형을 다시 확인하세요.'];
    else if (/일반/.test(tax)) inv = ['받을 수 있습니다', '부가가치세 일반과세자는 세금계산서를 발급합니다.'];
    set('invoice', `<b style="font-size:20px">${inv[0]}</b><p style="margin:6px 0 0">${inv[1]}</p><p class="bh-hint">일반 기준 안내이며 세무 조언이 아닙니다. 실제 발급 의무와 공제 여부는 거래에 따라 달라집니다.</p>`);
    const n = String(r.b_no);
    const cell = (l, v) => `<div class="bh-stat"><div class="l">${l}</div><div class="v" style="font-size:15px">${v}</div></div>`;
    set('struct', `<div class="bh-stats">${cell('앞 3자리 ' + esc(n.slice(0, 3)), '세무서 코드')}${cell('가운데 2자리 ' + esc(n.slice(3, 5)), esc(r.kind || '-'))}${cell('뒤 5자리 ' + esc(n.slice(5)), '일련번호 4 + 검증 1')}</div><p class="bh-hint">이 번호만으로 현재 소재지나 관할 세무서를 알 수 없습니다.</p>`);
    const y = new Date().getFullYear();
    const rows = (st === 'closed' || st === 'unregistered') ? [] : [
      ...(exempt ? [[2, 10, '사업장현황신고', '면세 개인사업자']] : [[1, 25, '부가세 확정신고', '2기분 (7~12월)'], [7, 25, '부가세 확정신고', '1기분 (1~6월)']]),
      ...(corp ? [[4, 25, '부가세 예정신고', '1기 예정'], [10, 25, '부가세 예정신고', '2기 예정'], [3, 31, '법인세 신고', '12월 결산법인']] : [[5, 31, '종합소득세 신고', '개인사업자']]),
    ];
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const up = rows.map(([m, d, t, s]) => { let dt = new Date(y, m - 1, d); if (dt < today) dt = new Date(y + 1, m - 1, d); return [dt, t, s]; }).sort((a, b) => a[0] - b[0]);
    set('sched', up.length ? up.map(([dt, t, s]) => `<div class="bh-dd"><span class="n">D-${Math.round((dt - today) / 86400000)}</span><span class="t">${t}<br /><span class="d">${dt.getFullYear()}.${dt.getMonth() + 1}.${dt.getDate()} · ${s}</span></span></div>`).join('') + '<p class="bh-hint">법정 기한 기준이며 주말이면 다음 영업일까지입니다. 업종·규모에 따라 달라질 수 있습니다.</p>' : '<p class="bh-hint">신고 일정이 없는 상태입니다.</p>');
  }

  // ---------- 사업자 정보(공정위 통신판매 · 근로복지공단 고용산재 · 금융위 기업기본정보) · 상호/대표자 찾기 ----------
  const stateCls = (s) => (s === '정상영업' ? 'active' : /휴업/.test(s || '') ? 'suspended' : 'closed');
  const isCorpBno = (b) => { const m = Number(String(b).slice(3, 5)); return m >= 81 && m <= 88; };
  // 세 자료를 한 표로: 법인 기업기본정보(c) > 통신판매(x) > 고용산재(s) 순으로 앞선 값을 쓴다
  function renderInfo(el, bno, x, s, c) {
    const name = (c && c.name) || (x && x.name) || (s && s.name);
    if (!name) {
      el.innerHTML = '<p>공개 자료에서 상호·대표자 정보를 찾지 못했습니다.</p><p class="bh-hint">통신판매업 신고, 고용·산재보험 가입(직원 고용), 금융위원회 기업기본정보(법인) 중 어디에도 없는 사업자입니다. 국세청 등록 상태는 위에서 확인할 수 있습니다.</p>';
      return;
    }
    const corp = c ? true : x ? !!x.corp : s ? !!s.corp : isCorpBno(bno);
    const ceo = (c && c.ceo) || (x && x.ceo) || '';
    const addr = (c && c.address) || (x && x.addr) || (s && s.addr) || '';
    document.title = `${name} 사업자등록번호 ${fmtBno(bno)} | 비즈헬프`;
    const h1 = $('[data-bh-lookup-form] h1'); if (h1) h1.textContent = `${name} 사업자 정보`;
    const sum = $('[data-bh-x="sumname"]'); if (sum) sum.innerHTML = `${esc(name)}${ceo ? ` (대표 ${esc(ceo)})` : ''}. `;
    const row = (k, v) => (v ? `<dt>${k}</dt><dd>${v}</dd>` : '');
    const src = [c && '금융위원회 기업기본정보', x && '공정거래위원회 통신판매사업자 공개 자료(매주 갱신)', s && '근로복지공단 고용·산재보험 가입 사업장(연 1회 갱신)'].filter(Boolean);
    el.innerHTML = `<dl class="bh-kv">
        ${row('상호', esc(name) + (c && c.nameEn ? ` <span class="bh-hint">${esc(c.nameEn)}</span>` : ''))}
        ${row('대표자', ceo ? esc(ceo) + (corp ? '' : ' <span class="bh-badge">개인정보 보호로 일부 가림</span>') : '')}
        ${row('구분', corp ? `법인${c && c.kind ? ` · ${esc(c.kind)}` : ''}${c && c.market ? ` · ${esc(c.market)}` : ''}${c && c.sme ? ' · 중소기업' : ''}` : '개인')}
        ${row('법인등록번호', c && c.crno ? esc(c.crno.replace(/^(\d{6})(\d{7})$/, '$1-$2')) : '')}
        ${row('설립일', c && c.established ? fmtDate(c.established) : '')}
        ${row('사업장 주소', addr ? esc(addr) + (corp ? '' : ' <span class="bh-hint">(읍·면·동까지)</span>') : '')}
        ${row('업종', esc((c && c.industry) || (s && s.ind) || ''))}
        ${row('주요 사업', c && c.mainBiz ? esc(c.mainBiz) : '')}
        ${row('직원 수', c && c.employees ? `${c.employees.toLocaleString('ko-KR')}명 <span class="bh-hint">(금융위 기업정보)</span>` : '')}
        ${row('상시근로자', s && s.workers ? `${s.workers.toLocaleString('ko-KR')}명 <span class="bh-hint">(고용·산재보험${s.sites > 1 ? `, 사업장 ${s.sites}곳 합계` : ''})</span>` : '')}
        ${row('고용·산재보험', s ? `${s.active ? '가입 중' : '소멸'}${s.est ? ` · 성립 ${fmtDate(s.est)}` : ''}` : '')}
        ${row('홈페이지', c && c.homepage ? `<a href="${esc(c.homepage)}" target="_blank" rel="noopener nofollow">${esc(c.homepage.replace(/^https?:\/\//, ''))}</a>` : '')}
        ${x ? row('통신판매 신고', `${fmtDate(x.reported)} · ${esc(x.office || '')}`) + row('통신판매 상태', `<span class="bh-st ${stateCls(x.state)}">${esc(x.state || '-')}</span>`) + row('판매 방식', esc(x.sale || '')) + row('취급 품목', esc(x.items || '')) : ''}
      </dl>
      <p class="bh-hint">자료: ${src.join(', ')}. 자료마다 갱신 시점이 달라 현재와 다를 수 있습니다.</p>`;
  }
  function loadInfo(bno) {
    const el = $('[data-bh-x="info"]');
    if (!el) return;
    api(`/api/biz/info?b_no=${bno}`).then((j) => {
      const x = j.found ? j.info : null, s = j.ins || null;
      renderInfo(el, bno, x, s, null);
      if (!isCorpBno(bno)) return;
      // 법인이면 금융위 기업기본정보로 대표자·설립일·직원 수 등을 더한다 (상호로 찾고 사업자번호로 확인)
      api(`/api/biz/corp?b_no=${bno}`).then((k) => { if (k.found) renderInfo(el, bno, x, s, k.corp); }).catch(() => {});
    }).catch((e) => { el.innerHTML = `<p class="bh-hint err">${esc(e.message)}</p>`; });
  }
  // 경영지표: 금감원 DART 공시(외부감사 대상 법인만). 공시 대상이 아니면 카드를 숨긴다
  function loadFin(bno) {
    const card = $('[data-bh-fin]'), el = $('[data-bh-x="fin"]');
    if (!card || !el) return;
    const won = (v) => {
      if (v == null) return '-';
      const a = Math.abs(v), s = v < 0 ? '-' : '';
      return a >= 1e12 ? `${s}${(a / 1e12).toFixed(2)}조원` : a >= 1e8 ? `${s}${Math.round(a / 1e8).toLocaleString('ko-KR')}억원` : `${s}${Math.round(a / 1e4).toLocaleString('ko-KR')}만원`;
    };
    const ask = (msg) => {
      card.hidden = false;
      el.innerHTML = `<p class="bh-sub" style="margin:0 0 10px">${msg}</p><form class="bh-inrow" data-bh-fin-form><input class="bh-inp" name="n" placeholder="상호 예) 네이버" aria-label="상호" /><button class="bh-btn accent">경영지표 찾기</button></form>`;
      $('[data-bh-fin-form]', el).addEventListener('submit', (e) => { e.preventDefault(); const v = e.target.n.value.trim(); if ([...v].length >= 2) { el.innerHTML = skel(3); run(v); } });
    };
    const run = (name) => api(`/api/biz/dart?v=2&b_no=${bno}${name ? `&name=${encodeURIComponent(name)}` : ''}`).then((j) => {
      if (j.reason === 'no-name' || (name && !j.found)) { ask(name ? '그 상호로는 이 사업자번호의 공시를 찾지 못했습니다. 표기를 바꿔(영문·줄임말 등) 다시 입력해 보세요. 외부감사 대상 법인만 공시됩니다.' : '상호를 알면 입력해 주세요. 외부감사 대상 법인이면 금융감독원 공시(매출·영업이익 등)를 찾아 드립니다.'); return; }
      if (j.reason === 'not-disclosed' && !name) { ask('이 상호로는 DART 공시를 찾지 못했습니다. DART에 다른 표기(영문 등)로 올라 있다면 입력해 보세요. 외부감사 대상 법인만 공시됩니다.'); return; }
      if (!j.found || !j.finance) { card.hidden = true; return; }
      const f = j.finance, c = j.corp, yrs = [f.year - 2, f.year - 1, f.year];
      card.hidden = false;
      el.innerHTML = `<p class="bh-sub" style="margin:0 0 10px">${esc(c.name)}${c.market ? ` · ${esc(c.market)}` : ''}${c.established ? ` · 설립 ${fmtDate(c.established)}` : ''} · ${esc(f.basis)}재무제표 기준</p>
        <div class="bh-tbl"><table><thead><tr><th></th>${yrs.map((y) => `<th>${y}년</th>`).join('')}</tr></thead><tbody>${f.items.map((it) => `<tr><th>${esc(it.label)}</th>${it.values.map((v) => `<td>${won(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        <p class="bh-hint">자료: 금융감독원 전자공시(DART) 사업보고서. 외부감사 대상 법인만 공시되며, 단위는 원을 억·조로 줄여 보여 줍니다. 정정공시에 따라 달라질 수 있습니다.</p>`;
    }).catch(() => { card.hidden = true; });
    run();
  }
  const so = $('[data-bh-search-out]');
  if (so) {
    const sp = new URLSearchParams(location.search);
    const by = sp.get('by') === 'ceo' ? 'ceo' : 'name', sq = (sp.get('q') || '').trim();
    if ([...sq].length >= 2) {
      // 헤더 검색은 글자를 상호로 찾으니, 같은 말로 대표자(또는 상호) 검색을 다시 해 볼 링크를 둔다
      const alt = by === 'ceo' ? 'name' : 'ceo';
      $('[data-bh-search-alt]').innerHTML = `<a href="/search/?by=${alt}&q=${encodeURIComponent(sq)}">‘${esc(sq)}’을(를) ${alt === 'ceo' ? '법인 대표자 이름' : '상호'}으로 다시 찾기 →</a>`;
      so.hidden = false; so.innerHTML = skel(5);
      api(`/api/biz/search?by=${by}&q=${encodeURIComponent(sq)}`).then((j) => {
        $('[data-bh-search-title]').textContent = `‘${sq}’ ${by === 'ceo' ? '법인 대표자' : '상호'} 검색 결과`;
        so.innerHTML = j.results.length
          ? `<ul class="bh-list">${j.results.map((x) => `<li><a href="/biz/${x.bno}"><span class="t"><b>${esc(x.name)}</b> <span class="bh-hint">${fmtBno(x.bno)} · ${x.corp ? '법인' : '개인'} · 대표 ${esc(x.ceo || '-')} · ${esc((x.addr || '').split(' ').slice(0, 3).join(' '))}</span></span><span class="bh-st ${stateCls(x.state)}">${esc(x.state || '')}</span></a></li>`).join('')}</ul>${j.results.length >= 30 ? '<p class="bh-hint">30건까지만 보여 줍니다. 상호를 더 길게 입력해 보세요.</p>' : ''}`
          : '<p>찾은 사업자가 없습니다.</p><p class="bh-hint">상호 앞부분부터 입력해 보세요. 온라인 판매를 신고한 사업자만 들어 있습니다.</p>';
      }).catch((e) => { so.innerHTML = `<p class="bh-hint err">${esc(e.message)}</p>`; });
    }
  }

  // ---------- 사업자 조회 결과 ----------
  const ntsEl = $('[data-bh-nts]');
  if (ntsEl && validBizNo(q)) {
    recent.add(q);
    document.title = `${fmtBno(q)} 사업자 휴폐업 조회 | 비즈헬프`;
    const extra = $('[data-bh-extra]'); if (extra) { extra.hidden = false; loadInfo(q); loadFin(q); }
    const help = $('[data-bh-lookup-help]'); if (help) help.hidden = true;
    const npsEl = $('[data-bh-nps]');
    ntsEl.hidden = false; npsEl.hidden = false;
    const ic = '<span class="bh-ci"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="12" r="2.2"/><path d="M14 10h4M14 14h4"/></svg></span>';
    const ic2 = '<span class="bh-ci"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19h16"/><path d="m5 15 4-4 3 3 6-7"/></svg></span>';
    ntsEl.innerHTML = `<div class="bh-card-h">${ic}<h2>국세청 등록 상태</h2></div>${skel(5)}`;
    api('/api/biz/status', { b_no: [q] }).then((j) => {
      const r = j.results[0];
      ntsEl.innerHTML = `<div class="bh-card-h">${ic}<h2>국세청 등록 상태${demo(j.demo)}</h2></div>
        <div class="bh-big">${fmtBno(r.b_no)}</div>
        <p style="margin:8px 0 16px"><span class="bh-st ${r.statusCode}">${esc(r.status)}</span></p>
        <dl class="bh-kv">
          <dt>사업자 구분</dt><dd>${esc(r.kind || '-')}</dd>
          <dt>과세유형</dt><dd>${esc(r.taxType || '-')}</dd>
          ${r.closedAt ? `<dt>폐업일</dt><dd>${fmtDate(r.closedAt)}</dd>` : ''}
          ${r.taxTypeChangedAt ? `<dt>과세유형 전환일</dt><dd>${fmtDate(r.taxTypeChangedAt)}</dd>` : ''}
          ${r.invoiceAppliedAt ? `<dt>세금계산서 적용일</dt><dd>${fmtDate(r.invoiceAppliedAt)}</dd>` : ''}
          <dt>단위과세 전환</dt><dd>${r.unitTax ? '예' : '아니오'}</dd>
        </dl>
        <p class="bh-hint">국세청 실시간 조회 결과입니다. 상호·대표자는 아래 사업자 정보에, 매출은 금융감독원 공시 대상 법인만 경영지표에 나옵니다.</p>`;
      fillExtra(r);
    }).catch((e) => {
      ntsEl.innerHTML = `<div class="bh-card-h">${ic}<h2>국세청 등록 상태</h2></div><p class="bh-hint err">${esc(e.message)}</p>`;
      // 상태 없이도 번호 구조는 그리고, 상태가 있어야 하는 카드는 안내만 남긴다
      fillExtra({ b_no: q, statusCode: 'unknown', kind: '' });
      ['invoice', 'sched'].forEach((k) => { const el = $(`[data-bh-x="${k}"]`); if (el) el.innerHTML = '<p class="bh-hint">국세청 상태를 확인한 뒤 보여 드립니다.</p>'; });
      const sum = $('[data-bh-x="summary"]'); if (sum) sum.textContent = '';
    });

    const loadNps = (name) => {
      const head = (d) => `<div class="bh-card-h">${ic2}<h2>직원 수 · 평균 급여 <span class="bh-badge">추정</span>${demo(d)}</h2></div>`;
      npsEl.innerHTML = head(false) + skel(4);
      api(`/api/biz/nps?b_no=${q}${name ? `&name=${encodeURIComponent(name)}` : ''}`).then((j) => {
        const filter = `<form class="bh-inrow" data-bh-nps-form style="margin-top:12px"><input class="bh-inp" placeholder="상호로 좁히기" value="${esc(name || '')}" aria-label="상호" /><button class="bh-btn ghost">찾기</button></form>`;
        npsEl.innerHTML = head(j.demo) + (!j.workplaces.length
          ? '<p>국민연금에 가입된 사업장을 찾지 못했습니다.</p><p class="bh-hint">1인 사업자이거나 직원이 없으면 나오지 않을 수 있습니다.</p>'
          : j.workplaces.map((x) => `<div style="margin-bottom:16px">
              <b style="font-size:16px">${esc(x.name)}</b> <span class="bh-badge">${fmtDate(x.dataMonth)} 기준</span>
              <div class="bh-hint" style="margin-top:2px">${esc(x.industry || '')}${x.address ? ' · ' + esc(x.address) : ''}</div>
              <div class="bh-stats">
                <div class="bh-stat"><div class="l">가입자(직원) 수</div><div class="v">${won(x.members)}<span class="u">명</span></div></div>
                <div class="bh-stat"><div class="l">평균 월급 추정</div><div class="v">${man(x.avgMonthlyWage)}<span class="u">만원</span></div></div>
                <div class="bh-stat"><div class="l">평균 연봉 추정</div><div class="v">${man(x.avgMonthlyWage * 12)}<span class="u">만원</span></div></div>
              </div></div>`).join('') + '<p class="bh-hint">국민연금은 사업자번호 앞 6자리만 공개하므로 다른 사업장이 섞일 수 있습니다. 급여는 연금 고지액÷가입자÷보험료율로 계산한 추정치이며, 기준소득월액 상한 때문에 고액 급여 사업장은 낮게 나옵니다.</p>') + filter;
        const f = $('[data-bh-nps-form]', npsEl);
        f.addEventListener('submit', (e) => { e.preventDefault(); loadNps(f.querySelector('input').value.trim()); });
      }).catch((e) => {
        npsEl.innerHTML = head(false) + `<p class="bh-hint err">${esc(e.message)}</p><button type="button" class="bh-btn ghost" data-bh-nps-retry>다시 시도</button>`;
        $('[data-bh-nps-retry]', npsEl).addEventListener('click', () => loadNps(name));
      });
    };
    loadNps('');
  } else if (ntsEl && q) {
    const h = $('[data-bh-lookup-form] [data-bh-recent]');
    if (h) { h.className = 'bh-hint err'; h.textContent = '유효하지 않은 사업자등록번호입니다. 다시 확인해 주세요.'; }
  }

  // ---------- 일괄 조회 ----------
  const bulkGo = $('[data-bh-bulk-go]');
  if (bulkGo) {
    let rows = [];
    const out = $('[data-bh-bulk-out]'), hint = $('[data-bh-bulk-hint]'), csv = $('[data-bh-bulk-csv]');
    bulkGo.addEventListener('click', () => {
      const nums = Array.from(new Set(($('[data-bh-bulk-input]').value.match(/\d[\d-]{8,11}\d/g) || []).map(digits).filter((n) => n.length === 10)));
      if (!nums.length) { hint.className = 'bh-hint err'; hint.textContent = '사업자번호(10자리)를 찾지 못했습니다.'; return; }
      hint.className = 'bh-hint'; hint.textContent = nums.length > 100 ? `${nums.length}개 중 앞 100개만 조회합니다.` : `${nums.length}개 조회`;
      bulkGo.disabled = true; bulkGo.textContent = '조회 중…';
      out.hidden = false; out.innerHTML = skel(6);
      api('/api/biz/status', { b_no: nums.slice(0, 100) }).then((j) => {
        rows = j.results;
        const cnt = (...c) => rows.filter((r) => c.includes(r.statusCode)).length;
        out.innerHTML = `<div class="bh-card-h"><h2>결과 ${rows.length}건${demo(j.demo)}</h2></div>
          <div class="bh-chips" style="margin:0 0 12px"><span class="bh-st active">계속 ${cnt('active')}</span><span class="bh-st suspended">휴업 ${cnt('suspended')}</span><span class="bh-st closed">폐업 ${cnt('closed')}</span><span class="bh-st unregistered">미등록·오류 ${cnt('unregistered', 'invalid')}</span></div>
          <div class="bh-tbl"><table><thead><tr><th>사업자번호</th><th>상태</th><th>과세유형</th><th>폐업일</th><th>구분</th></tr></thead><tbody>
          ${rows.map((r) => `<tr><td><a href="/biz/${r.b_no}">${fmtBno(r.b_no)}</a></td><td><span class="bh-st ${r.statusCode}">${esc(r.status)}</span></td><td>${esc(r.taxType || r.message || '-')}</td><td>${fmtDate(r.closedAt)}</td><td>${esc(r.kind || '-')}</td></tr>`).join('')}
          </tbody></table></div>`;
        csv.disabled = false;
      }).catch((e) => { out.innerHTML = `<p class="bh-hint err">${esc(e.message)}</p>`; })
        .finally(() => { bulkGo.disabled = false; bulkGo.textContent = '조회하기'; });
    });
    csv.addEventListener('click', () => {
      const lines = [['사업자번호', '상태', '과세유형', '폐업일', '구분']].concat(rows.map((r) => [fmtBno(r.b_no), r.status, r.taxType || r.message || '', r.closedAt || '', r.kind || '']))
        .map((a) => a.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
      a.download = `사업자_일괄조회_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click(); URL.revokeObjectURL(a.href);
    });
  }

  // 서식 자료실 목록: 검색어 + 분류 탭으로 카드 거르기
  const fSearch = $('[data-bh-fsearch]');
  if (fSearch) {
    let cat = 'all';
    const apply = () => {
      const q = fSearch.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      let shown = 0;
      $$('[data-bh-form]').forEach((el) => {
        const ok = (cat === 'all' || el.dataset.c === cat) && q.every((w) => el.dataset.k.includes(w));
        el.hidden = !ok;
        if (ok) shown++;
      });
      $$('[data-bh-fsec]').forEach((s) => { s.hidden = !$$('[data-bh-form]', s).some((el) => !el.hidden); });
      $('[data-bh-fempty]').hidden = shown > 0;
    };
    fSearch.addEventListener('input', apply);
    $$('[data-bh-fcat]').forEach((b) => b.addEventListener('click', () => {
      cat = b.dataset.bhFcat;
      $$('[data-bh-fcat]').forEach((x) => x.classList.toggle('on', x === b));
      apply();
    }));
  }

  // 서식 상세: 인쇄할 때 서식 종이만 body 바로 아래로 복사해 그것만 찍는다 (Ctrl+P 도 같음)
  const paper = $('[data-bh-paper] .fp-paper');
  if (paper) {
    let root = null;
    window.addEventListener('beforeprint', () => {
      root = document.createElement('div');
      root.className = 'bh-print-root';
      root.appendChild(paper.cloneNode(true));
      document.body.appendChild(root);
    });
    window.addEventListener('afterprint', () => { if (root) root.remove(); root = null; });
    $$('[data-bh-print]').forEach((b) => b.addEventListener('click', () => window.print()));
  }

  // 서식 자료실 전환·GA4 커스텀 이벤트 추적
  document.addEventListener('click', (e) => {
    const el = e.target && e.target.closest ? e.target.closest('[data-bh-track]') : null;
    if (!el) return;
    const ev = el.dataset.bhTrack;
    if (ev === 'form_file_download') {
      const box = $('[data-bh-after-dl]');
      if (box) box.hidden = false;
    }
    if (typeof window.gtag === 'function') {
      const params = {
        form_slug: el.dataset.bhSlug || '',
        form_category: el.dataset.bhCat || '',
        file_ext: el.dataset.bhExt || '',
        location: el.dataset.bhLoc || '',
      };
      const href = el.getAttribute('href');
      if (href && !href.startsWith('#')) params.target_url = href;
      Object.keys(params).forEach((k) => { if (!params[k]) delete params[k]; });
      window.gtag('event', ev, params);
    }
  });
})();
