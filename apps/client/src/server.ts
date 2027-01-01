export function normalizeServerUrl(input: string): string {
  const trimmed = input.trim().replace(/\/+$/, '');
  const url = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  if (!trimmed || !URL.canParse(url)) throw new Error('アドレスの形式が正しくありません');
  return url;
}

export async function checkServer(input: string): Promise<void> {
  const url = normalizeServerUrl(input);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${url}/health`, { signal: controller.signal });
    if (!res.ok) throw new Error(`サーバーが異常を返しました (HTTP ${res.status})`);
  } finally {
    clearTimeout(timer);
  }
}
