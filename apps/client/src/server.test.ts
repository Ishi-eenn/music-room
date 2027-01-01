import { afterEach, expect, it, vi } from 'vitest';
import { checkServer, normalizeServerUrl } from './server';

afterEach(() => vi.unstubAllGlobals());

it('スキームを補い、末尾のスラッシュを除く', () => {
  expect(normalizeServerUrl(' 192.168.0.2:3000/ ')).toBe('http://192.168.0.2:3000');
  expect(normalizeServerUrl('https://example.com')).toBe('https://example.com');
});

it('不正なアドレスを拒否する', () => {
  expect(() => normalizeServerUrl('')).toThrow();
  expect(() => normalizeServerUrl('http://a b')).toThrow();
});

it('指定したサーバーの/healthを確認する', async () => {
  const fetch = vi.fn().mockResolvedValue({ ok: true });
  vi.stubGlobal('fetch', fetch);
  await checkServer('host:3000');
  expect(fetch.mock.calls[0]?.[0]).toBe('http://host:3000/health');
});

it('サーバーの異常を失敗として扱う', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }));
  await expect(checkServer('host:3000')).rejects.toThrow('503');
});
