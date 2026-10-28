// data/og.json(slug → /assets/og/해시.png)을 ES 모듈로 읽어 준다
import { readFileSync } from 'node:fs';
export const og = JSON.parse(readFileSync(new URL('../data/og.json', import.meta.url), 'utf8'));
