import { linkedInUrl, safeHttpUrl } from '../utils/links';

describe('safeHttpUrl', () => {
  it('accepts http(s) and upgrades a bare host', () => {
    expect(safeHttpUrl('https://www.linkedin.com/in/someone')).toBe('https://www.linkedin.com/in/someone');
    expect(safeHttpUrl('linkedin.com/in/someone')).toBe('https://linkedin.com/in/someone');
    expect(safeHttpUrl('  https://maps.google.com/?q=1  ')).toBe('https://maps.google.com/?q=1');
  });

  it('rejects dangerous or malformed input', () => {
    for (const value of [
      'javascript:alert(1)',
      'JAVASCRIPT:alert(1)',
      'file:///etc/passwd',
      'data:text/html,<script>1</script>',
      'intent://scan/#Intent;scheme=zxing;end',
      'tel:+15550001234',
      'myapp://open',
      'https://user:secret@example.com/',
      'https://exa mple.com',
      'https://localhost',
      '',
      '   ',
      null,
      undefined,
    ]) {
      expect(safeHttpUrl(value)).toBeNull();
    }
  });
});

describe('linkedInUrl', () => {
  it('returns https LinkedIn links only', () => {
    expect(linkedInUrl('http://linkedin.com/in/a')).toBe('https://linkedin.com/in/a');
    expect(linkedInUrl('https://uk.linkedin.com/in/a')).toBe('https://uk.linkedin.com/in/a');
    expect(linkedInUrl('lnkd.in/abc')).toBe('https://lnkd.in/abc');
  });

  it('never invents a link and never opens a non-LinkedIn site from the LinkedIn button', () => {
    expect(linkedInUrl('')).toBeNull();
    expect(linkedInUrl(null)).toBeNull();
    expect(linkedInUrl('https://example.com/in/a')).toBeNull();
    expect(linkedInUrl('https://linkedin.com.evil.example/in/a')).toBeNull();
    expect(linkedInUrl('https://notlinkedin.com/in/a')).toBeNull();
    expect(linkedInUrl('javascript:alert(1)')).toBeNull();
  });
});
