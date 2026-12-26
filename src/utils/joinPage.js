/**
 * The website's page for joining, which the printed table cards lead to. A card holds the
 * team's name and code. Where the quiz runs changes with every Wi-Fi, so the page asks.
 *
 * Everything sits after '#', which browsers never send, so no code reaches the website.
 */
export const JOIN_PAGE = 'https://vighneshn2008.github.io/qnahut/join.html';

export const cardLink = ({ name, code }) =>
  `${JOIN_PAGE}#${new URLSearchParams({ team: name, code })}`;

/** The team that a card's link is for: { team, code }, or null. */
export function readCard(link) {
  let url;
  try {
    url = new URL(link);
  } catch {
    return null;
  }
  const params = new URLSearchParams(url.hash.slice(1));
  const code = params.get('code')?.trim();
  if (!url.pathname.endsWith('/join.html') || !code) return null;
  return { team: params.get('team')?.trim().slice(0, 60) || '', code };
}
