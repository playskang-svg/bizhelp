// 인스타 댓글 키워드 자동 DM 설정 원본. 댓글에 keyword가 있으면 해당 글의 링크를 DM으로 보낸다.
// 연결 도구(ManyChat 등) 또는 웹훅 핸들러가 이 파일을 읽거나 같은 내용으로 등록한다.
import { aiInfo } from './ai-info.mjs';

export const keyword = '자동화';
export const dmIntro = '댓글 감사합니다! 요청하신 정리 링크 보내드려요 👇';
export const dmFallback = 'https://on.bizhelp.kr/blog/'; // 글을 특정할 수 없을 때

// 게시물(캡션 첫 줄) → DM 링크
export const links = Object.fromEntries(aiInfo.map((x) => [x.hook.split('\n')[0], x.url]));
