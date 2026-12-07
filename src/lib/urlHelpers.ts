export function buildListInviteUrl(slug: string): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('list', slug);
  return url.toString();
}

export function buildJoinUrl(slug: string): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('list', slug);
  url.searchParams.set('action', 'join');
  return url.toString();
}

export function buildPersonalAccessUrl(slug: string, accessToken: string): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('list', slug);
  url.searchParams.set('token', accessToken);
  return url.toString();
}

export function buildWhatsAppShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
