import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Pagination } from '../components/ui/pagination';

function render(page: number, pageCount: number, getPageHref?: (page: number) => string) {
  return renderToStaticMarkup(createElement(Pagination, {
    label: 'Result pages', page, pageCount, getPageHref, onPageChange: vi.fn(),
  }));
}

describe('shared pagination', () => {
  it('hides navigation when everything fits on one page', () => {
    expect(render(1, 1)).toBe('');
  });

  it.each([
    [1, 10, [1, 2, 3, 4, 10], 1],
    [6, 10, [1, 5, 6, 7, 10], 2],
    [10, 10, [1, 7, 8, 9, 10], 1],
    [2, 2, [1, 2], 0],
  ] as const)('shows the correct page window for %s of %s', (page, count, pages, gaps) => {
    const html = render(page, count);
    expect(Array.from(html.matchAll(/aria-label="Page (\d+)"/g), (match) => Number(match[1]))).toEqual(pages);
    expect(html.match(/…/g) ?? []).toHaveLength(gaps);
    expect(html).toContain('aria-label="Page ' + page + '" aria-current="page"');
    expect(html).not.toContain('href=');
  });

  it('disables previous and next at the limits and keeps directory links navigable', () => {
    const href = (page: number) => '/employees?search=Care&page=' + page + '#employee-results';
    const first = render(1, 3, href);
    expect(first).toMatch(/<button(?=[^>]*disabled)(?=[^>]*aria-label="Previous page")/);
    expect(first).toContain('href="/employees?search=Care&amp;page=2#employee-results"');
    expect(first).not.toContain('page=0#');
    const last = render(3, 3);
    expect(last).toMatch(/<button(?=[^>]*disabled)(?=[^>]*aria-label="Next page")/);
  });
});
