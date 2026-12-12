import { describe, expect, it } from 'vitest';
import { escapeHtml } from '@/lib/export';

describe('escapeHtml', () => {
  it('escapes markup and quote characters before printable HTML interpolation', () => {
    expect(escapeHtml(`<img src=x onerror="alert('x')"> &`))
      .toBe('&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt; &amp;');
  });
});
