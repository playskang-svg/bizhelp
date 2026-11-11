// 자료실 서식: 모든 서식이 풀리는 zip(.docx/.xlsx)과 미리보기를 만들고, 수식 줄 번호가 맞는지 확인
import test from 'node:test';
import assert from 'node:assert/strict';
import { forms } from '../data/forms.mjs';
import { fileBuffer, fileExt, previewHtml } from '../src/forms/render.mjs';
import { unzip } from '../src/forms/ooxml.mjs';

test('서식 slug 는 겹치지 않고 60종 이상', () => {
  assert.equal(new Set(forms.map((f) => f.slug)).size, forms.length);
  assert.ok(forms.length >= 60);
});

test('모든 서식 파일이 열리는 OOXML zip 이다', () => {
  for (const f of forms) {
    const parts = unzip(fileBuffer(f)); // crc 가 틀리면 throw
    const main = fileExt(f) === 'docx' ? 'word/document.xml' : 'xl/worksheets/sheet1.xml';
    assert.ok(parts['[Content_Types].xml'] && parts[main], f.slug);
    assert.ok(!/[<>]\s*undefined|>undefined</.test(parts[main]), `${f.slug}: undefined 출력`);
    assert.ok(previewHtml(f).includes('fp-paper'), f.slug);
  }
});

test('급여명세서 실지급액 수식이 지급 합계 − 공제 합계를 가리킨다', () => {
  const ws = unzip(fileBuffer(forms.find((f) => f.slug === 'payslip')))['xl/worksheets/sheet1.xml'];
  // 머리 4줄 → 표 머리 8행, 자료는 9행부터: 지급 합계 15행, 공제 합계 22행, 실지급액 23행
  assert.match(ws, /<c r="C15"[^>]*><f>SUM\(C9:C14\)<\/f>/);
  assert.match(ws, /<c r="C22"[^>]*><f>SUM\(C16:C21\)<\/f>/);
  assert.match(ws, /<c r="C23"[^>]*><f>C15-C22<\/f>/);
});

test('모든 서식의 미리보기와 파일 맨 아래에 출처 bizhelp.kr', () => {
  for (const f of forms) {
    assert.ok(previewHtml(f).includes('출처: bizhelp.kr'), f.slug);
    const parts = unzip(fileBuffer(f));
    const main = parts['word/document.xml'] || parts['xl/worksheets/sheet1.xml'];
    assert.ok(main.includes('출처: bizhelp.kr'), f.slug);
  }
});
