# 0001: 技術スタック

状態: 承認(2027-01-01)

## 決定
Expo + NestJS + PostgreSQL + REST/JSON + Socket.IO + Spotify Web API。言語はTypeScript。

## 理由
- **Expo**: サーバーと言語を統一でき、ボーナスのWeb版にも同じコードを使える
- **NestJS**: 認証、入力検証、WebSocket、OpenAPI生成の仕組みが揃う
- **PostgreSQL**: 一意制約とトランザクションで、同時投票・同時編集を安全に扱える
- **REST/JSON**: 課題の推奨で、ツールが豊富
- **Spotify Web API**: Premium契約済み。ネイティブSDKに依存せず、Web版でも使える

## 検討した代替案
- Flutter: 型やコードをサーバーと共有できない
- Firebase: 競合対処がSDK任せになりやすい
- Jamendo: 有名曲が期待できない。Spotifyが使えない場合の代替とする

## 検証結果(2027-01-01)
`spikes/spotify.mjs` を本物のSpotifyに対して実行し、6項目すべて成功した(再生端末: iPhone)。
- 参加者のログインなしで、サーバーから曲を検索できる
- ホストだけの認可で、端末の取得、曲の指定再生、切り替え、停止ができる

## 残るリスク
- 開発モードの認可ユーザーは最大5人(2026年2月の発表)。ホストになれる人数が限られる
- ホストにはPremiumと、起動済みのSpotifyアプリが必要
- 利用制限の変更に備え、`MusicProvider` で差し替え可能にしておく
