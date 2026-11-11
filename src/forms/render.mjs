// 자료실 서식 데이터(data/forms.mjs) → 공통 형태 → HTML 미리보기 / .docx / .xlsx
import { docx, xlsx } from './ooxml.mjs';

// 미리보기·인쇄(PDF)·내려받은 파일 맨 아래에 모두 들어간다
export const FILE_FOOTER = '출처: bizhelp.kr (비즈헬프 무료 서식) · 일반 견본이므로 상황에 맞게 고쳐 쓰세요.';
const BLANK_DATE = '20　　년　　월　　일';
const SIGN_PRESETS = {
  biz: ['상호 또는 성명', '사업자등록번호(생년월일)', '주소', '대표자*'],
  person: ['성명*', '생년월일', '주소', '연락처'],
  simple: ['성명*'],
};

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// '이름:폭#=수식' → { name, w, num, calc }
function parseCol(spec) {
  const m = /^(.*?):(\d+)(#)?(?:=(.*))?$/.exec(spec);
  if (!m) return { name: spec, w: 14, num: false };
  return { name: m[1], w: Number(m[2]), num: !!m[3] || !!m[4], calc: m[4] };
}
const blankRows = (n, width) => Array.from({ length: n }, () => Array(width).fill(''));
const kvItem = (s) => { const [k, v = ''] = s.split('|'); return [k, v]; };

function normalizeBlock(b) {
  if (typeof b === 'string') return { type: 'p', text: b };
  const [t, a, c] = b;
  switch (t) {
    case 'p': case 'h': case 'note': case 'to': return { type: t, text: a };
    case 'date': return { type: 'date', text: a || BLANK_DATE };
    case 'ol': case 'ul': return { type: 'list', ordered: t === 'ol', items: a };
    case 'kv': return { type: 'kv', items: a.map(kvItem), wide: !!c?.wide, tall: !!c?.tall };
    case 'grid': {
      const cols = a.map(parseCol);
      return { type: 'grid', cols, rows: typeof c === 'number' ? blankRows(c, cols.length) : c };
    }
    case 'sign': {
      const preset = SIGN_PRESETS[c || 'biz'];
      return {
        type: 'sign',
        parties: a.map((role) => ({ role, fields: preset.map((f) => ({ label: f.replace('*', ''), sign: f.endsWith('*') })) })),
      };
    }
    default: throw new Error(`알 수 없는 블록 ${t}`);
  }
}

export function normalize(form) {
  const title = form.docTitle || form.title;
  if (form.doc) return { kind: 'doc', title, blocks: form.doc.map(normalizeBlock), footer: FILE_FOOTER };
  const s = form.sheet;
  const cols = s.cols.map(parseCol);
  const total = s.total === true ? cols.map((c, i) => (c.num && i > 0 ? i : -1)).filter((i) => i >= 0) : s.total || [];
  return {
    kind: 'sheet',
    title,
    top: (s.top || []).map(kvItem),
    cols,
    rows: typeof s.rows === 'number' ? blankRows(s.rows, cols.length) : s.rows || blankRows(15, cols.length),
    total,
    notes: s.notes || [],
    footer: FILE_FOOTER,
  };
}

export const fileExt = (form) => (form.doc ? 'docx' : 'xlsx');
export function fileBuffer(form) {
  const n = normalize(form);
  return n.kind === 'doc' ? docx(n) : xlsx(n);
}

// ---------- HTML 미리보기 (인쇄 겸용) ----------
const htmlText = (t) => esc(t).replace(/\n/g, '<br>');
function kvHtml(b) {
  const per = b.wide ? 1 : 2;
  let rows = '';
  for (let i = 0; i < b.items.length; i += per) {
    rows += '<tr>';
    const last = per === 2 && !b.items[i + 1];
    for (let j = 0; j < (last ? 1 : per); j++) {
      const it = b.items[i + j];
      rows += `<th>${esc(it[0])}</th><td${b.tall ? ' class="tall"' : ''}${last ? ' colspan="3"' : ''}>${esc(it[1])}</td>`;
    }
    rows += '</tr>';
  }
  return `<table class="fp-kv${per === 1 ? ' wide' : ''}">${rows}</table>`;
}
function gridHtml(cols, rows, total) {
  const sum = cols.reduce((a, c) => a + c.w, 0);
  const head = `<tr>${cols.map((c) => `<th style="width:${Math.round((c.w / sum) * 1000) / 10}%">${esc(c.name)}</th>`).join('')}</tr>`;
  const shown = (v) => (typeof v === 'string' && v.startsWith('=') ? '' : v);
  const body = rows.map((r) => `<tr>${cols.map((c, i) => `<td${c.num ? ' class="n"' : ''}>${htmlText(shown(r[i]))}</td>`).join('')}</tr>`).join('');
  const foot = total?.length ? `<tr class="sum">${cols.map((c, i) => `<td>${i === 0 ? '합계' : ''}</td>`).join('')}</tr>` : '';
  return `<table class="fp-grid">${head}${body}${foot}</table>`;
}

export function previewHtml(form) {
  const n = normalize(form);
  let inner = `<h2 class="fp-title">${esc(n.title)}</h2>`;
  if (n.kind === 'sheet') {
    if (n.top.length) inner += kvHtml({ items: n.top, wide: true });
    inner += gridHtml(n.cols, n.rows, n.total);
    inner += n.notes.map((t) => `<p class="fp-note">${htmlText(t)}</p>`).join('');
  } else {
    for (const b of n.blocks) {
      switch (b.type) {
        case 'p': inner += `<p>${htmlText(b.text)}</p>`; break;
        case 'h': inner += `<h3>${htmlText(b.text)}</h3>`; break;
        case 'note': inner += `<p class="fp-note">${htmlText(b.text)}</p>`; break;
        case 'to': inner += `<p class="fp-to">${htmlText(b.text)}</p>`; break;
        case 'date': inner += `<p class="fp-date">${htmlText(b.text)}</p>`; break;
        case 'list': inner += `<${b.ordered ? 'ol' : 'ul'} class="fp-list">${b.items.map((t) => `<li>${htmlText(t)}</li>`).join('')}</${b.ordered ? 'ol' : 'ul'}>`; break;
        case 'kv': inner += kvHtml(b); break;
        case 'grid': inner += gridHtml(b.cols, b.rows); break;
        case 'sign':
          inner += b.parties.map((p) => `<div class="fp-sign"><b>[${esc(p.role)}]</b><table class="fp-kv wide">${p.fields.map((f) => `<tr><th>${esc(f.label)}</th><td>${f.sign ? '<span class="fp-seal">(서명 또는 인)</span>' : ''}</td></tr>`).join('')}</table></div>`).join('');
          break;
      }
    }
  }
  inner += `<p class="fp-foot">${esc(n.footer)}</p>`;
  return `<div class="fp-paper${n.kind === 'sheet' && n.cols.length > 7 ? ' landscape' : ''}">${inner}</div>`;
}
