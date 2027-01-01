// 技術検証: 新規のSpotifyアプリで、検索と再生操作が使えるか(ADR 0001の未検証リスク)
// 実行: node --env-file=.env spikes/spotify.mjs
// トークンや秘密情報は表示も保存もしない。
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';

const { SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret } = process.env;
if (!id || !secret) {
  console.error('.envのSPOTIFY_CLIENT_IDとSPOTIFY_CLIENT_SECRETを設定してください');
  process.exit(1);
}
const REDIRECT = 'http://127.0.0.1:8888/callback';
const results = [];
const step = async (name, fn) => {
  try {
    const { detail, value } = await fn();
    results.push(true);
    console.log(`OK  ${name}: ${detail}`);
    return value;
  } catch (e) {
    results.push(false);
    console.log(`NG  ${name}: ${e.message}`);
  }
};

async function token(params) {
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}` },
    body: new URLSearchParams(params),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`HTTP ${res.status} ${body.error ?? ''} ${body.error_description ?? ''}`);
  return body.access_token;
}

async function api(accessToken, method, path, body) {
  const res = await fetch(`https://api.spotify.com/v1${path}`, {
    method,
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status} ${text.slice(0, 300)}`);
  try { return JSON.parse(text); } catch { return null; } // 再生操作は本文が空のことがある
}

function login() {
  const state = randomBytes(16).toString('hex');
  const url = `https://accounts.spotify.com/authorize?${new URLSearchParams({
    client_id: id, response_type: 'code', redirect_uri: REDIRECT, state,
    scope: 'user-read-playback-state user-modify-playback-state',
  })}`;
  return new Promise((resolve, reject) => {
    const done = (fn, arg) => { clearTimeout(timer); server.close(); fn(arg); };
    const server = createServer((req, res) => {
      const u = new URL(req.url, REDIRECT);
      if (u.pathname !== '/callback') return res.writeHead(404).end();
      if (u.searchParams.get('state') !== state) return res.writeHead(400).end('invalid state');
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', Connection: 'close' });
      res.end('ターミナルに戻ってください');
      const code = u.searchParams.get('code');
      if (code) done(resolve, code);
      else done(reject, new Error(`認可されませんでした: ${u.searchParams.get('error')}`));
    });
    const timer = setTimeout(() => done(reject, new Error('3分以内にログインされませんでした')), 180_000);
    server.on('error', (e) => done(reject, e));
    server.listen(8888, '127.0.0.1', () => console.log(`\nブラウザで開いて許可してください:\n${url}\n`));
  });
}

const tracks = await step('1. ユーザーのログインなしで検索', async () => {
  const t = await token({ grant_type: 'client_credentials' });
  const r = await api(t, 'GET', `/search?${new URLSearchParams({ q: 'YOASOBI', type: 'track', limit: '5', market: 'JP' })}`);
  const items = r.tracks.items;
  if (items.length < 2) throw new Error('曲が2件以上見つかりません');
  return { value: items, detail: items.map((x) => x.name).join(' / ') };
});

const user = await step('2. ホストの認可', async () => {
  const code = await login();
  return { value: await token({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT }), detail: '成功' };
});

const device = user && await step('3. 再生端末の取得', async () => {
  const { devices } = await api(user, 'GET', '/me/player/devices');
  const d = devices.find((x) => x.is_active && !x.is_restricted) ?? devices.find((x) => !x.is_restricted);
  if (!d) throw new Error('端末がありません。Spotifyアプリを開き、1曲再生してから再実行してください');
  return { value: d, detail: `${d.name} (${d.type})` };
});

if (tracks && device) {
  const q = `device_id=${encodeURIComponent(device.id)}`;
  const nowPlaying = async () => {
    await sleep(3000); // 状態の反映を待つ
    return api(user, 'GET', '/me/player');
  };
  const play = (name, track) => step(name, async () => {
    await api(user, 'PUT', `/me/player/play?${q}`, { uris: [track.uri] });
    const s = await nowPlaying();
    // 市場によって別IDに置き換わることがあるため、曲名で比べる
    if (!s?.is_playing || s.item?.name !== track.name) throw new Error(`再生中の曲が違います: ${s?.item?.name ?? 'なし'}`);
    return { detail: `${s.item.name} を再生中` };
  });
  await play('4. 指定した曲の再生', tracks[0]);
  await play('5. 次の曲への切り替え', tracks[1]);
  await step('6. 一時停止', async () => {
    await api(user, 'PUT', `/me/player/pause?${q}`);
    if ((await nowPlaying())?.is_playing) throw new Error('再生が止まっていません');
    return { detail: '停止を確認' };
  });
}

const ok = results.length === 6 && results.every(Boolean);
console.log(ok ? '\n結果: 6項目すべて成功' : '\n結果: 未達の項目があります');
process.exit(ok ? 0 : 1);
