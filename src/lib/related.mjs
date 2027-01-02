// 카테고리에 갇히지 않고 제목·요약의 핵심 단어가 겹치는 글을 고른다.
// 너무 흔한 말(방법·절차·확인 등)은 겹쳐도 관련성 신호가 아니라서 미리 뺀다.
const STOPWORDS = new Set([
  '방법', '절차', '기준', '신청', '가이드', '정리', '총정리', '확인', '경우', '이유',
  '비교', '안내', '종류', '제도', '유의점', '사항', '대한', '관리', '작성', '발급',
  '처리', '시기', '시점', '개요', '기한', '서류', '자격', '내용', '준비', '주의',
  '규정', '실무', '요건', '요약', '위한', '경우도', '때는', '경우가', '이렇게', '자주',
  '사업자', '소상공인', '정리했습니다', '정리했다', '있습니다', '있다', '경우에는',
]);

function keywordSet(article) {
  const text = `${article.title} ${article.summary}`;
  const words = text.match(/[가-힣A-Za-z0-9]{2,}/g) || [];
  return new Set(words.filter((w) => !STOPWORDS.has(w)));
}

export function pickRelated(article, allArticles, n = 3) {
  const kw = keywordSet(article);
  const scored = allArticles
    .filter((a) => a.slug !== article.slug)
    .map((a) => {
      const okw = keywordSet(a);
      let score = 0;
      for (const w of kw) if (okw.has(w)) score += 1;
      if (a.category === article.category) score += 0.5;
      return { a, score };
    })
    .sort((x, y) => y.score - x.score);
  const picked = scored.slice(0, n).map((s) => s.a);
  // relatedSlugs: 글에서 직접 지정한 내부링크는 자동 추천 뒤에 덧붙인다(자동 추천은 그대로 유지).
  const pinned = (article.relatedSlugs || [])
    .map((slug) => allArticles.find((a) => a.slug === slug))
    .filter((a) => a && !picked.some((p) => p.slug === a.slug));
  return [...picked, ...pinned];
}
