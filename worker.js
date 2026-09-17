export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.protocol !== 'https:' && !url.hostname.includes('localhost') && !url.hostname.endsWith('.workers.dev')) {
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }

    return env.ASSETS.fetch(request);
  },
};
