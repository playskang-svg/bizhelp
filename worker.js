export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.protocol !== 'https:' && !url.hostname.includes('localhost') && !url.hostname.endsWith('.workers.dev')) {
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }

    const response = await env.ASSETS.fetch(request);
    const newHeaders = new Headers(response.headers);

    // 보안 기본 헤더
    newHeaders.set('X-Content-Type-Options', 'nosniff');
    newHeaders.set('X-Frame-Options', 'SAMEORIGIN');
    newHeaders.set('Referrer-Policy', 'strict-origin-when-cross-origin');

    const pathname = url.pathname;
    const isStaticAsset =
      pathname.startsWith('/assets/') ||
      pathname.endsWith('.webp') ||
      pathname.endsWith('.png') ||
      pathname.endsWith('.jpg') ||
      pathname.endsWith('.jpeg') ||
      pathname.endsWith('.svg') ||
      pathname.endsWith('.css') ||
      pathname.endsWith('.js') ||
      pathname.endsWith('.woff2');

    if (isStaticAsset) {
      // 불변 정적 에셋: 1년 브라우저 및 CDN 영구 캐시
      newHeaders.set('Cache-Control', 'public, max-age=31536000, immutable');
    } else {
      // HTML 문서: 브라우저는 항상 revalidate, CDN 에지는 1시간 캐시 및 백그라운드 갱신
      newHeaders.set('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
    }

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: newHeaders,
    });
  },
};
