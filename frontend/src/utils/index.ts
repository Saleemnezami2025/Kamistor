// Builds an in-app link like "/Shop?category=women". The page name keeps its case so links match the
// canonical URLs and sitemap (routes are case-insensitive); the query string is never altered, so values
// such as tracking numbers and search terms reach the page exactly as typed.
export function createPageUrl(pageName: string) {
    const [path, query] = pageName.split(/\?(.*)/s);
    return '/' + path.replace(/ /g, '-') + (query ? `?${query}` : '');
}
