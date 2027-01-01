import { describe, expect, it } from 'vitest';
import { sourceName } from './source-name';

const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36';

describe('sourceName', () => {
  it('names the website and drops the page address', () => {
    expect(sourceName({ origin: 'https://Shop.example.com', userAgent: CHROME })).toBe('shop.example.com');
    expect(sourceName({ referer: 'https://example.com/orders/42?email=a@b.c', userAgent: CHROME })).toBe('example.com');
  });

  it('names the tool when no website is sent', () => {
    expect(sourceName({ userAgent: 'curl/8.7.1' })).toBe('curl');
    expect(sourceName({ userAgent: 'PostmanRuntime/7.43.0' })).toBe('Postman');
    expect(sourceName({ userAgent: 'python-requests/2.32.3' })).toBe('Python');
    expect(sourceName({ userAgent: 'node' })).toBe('Node.js');
    expect(sourceName({ userAgent: CHROME })).toBe('Web browser');
    expect(sourceName({ userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1)' })).toBe('Bot');
  });

  it('never keeps what it does not recognise', () => {
    expect(sourceName({ origin: 'null', userAgent: 'secret-app/1.0 jane@example.com' })).toBe('Other app');
    expect(sourceName({ origin: 'file:///Users/jane/index.html' })).toBe('Other app');
    expect(sourceName({})).toBe('Other app');
  });
});
