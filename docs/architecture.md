# アーキテクチャ

```
Expoアプリ --REST(更新・取得)--> NestJS --> PostgreSQL
    ^------Socket.IO(変更通知)-----+  \--> Spotify Web API(検索・再生操作)
```

APIリファレンスは起動後の `/docs`。

## フォルダ構成

フォルダは必要になった時点で作る。空フォルダは作らない。

```
apps/
  api/src/           NestJS
    auth/            登録、ログイン、Google連携、トークン
    users/           プロフィール、友達
    events/          Music Track Vote
    playlists/       Music Playlist Editor
    music/           MusicProviderとSpotify実装
    realtime/        Socket.IOの変更通知
    database/        接続、テーブル定義、マイグレーション
    common/          操作ログなど、複数の機能で使うもの
  client/src/        Expo(iOS / Android / Web)
    app/             画面(Expo Router)
    features/        機能ごとの部品と処理
    api/             サーバーとの通信
    components/      共通のUI部品
load/                k6のシナリオと測定結果
infra/               本番用の設定(公開する場合だけ)
docs/ scripts/ spikes/
```

置き場所のルール:

- 機能ごとに分け、controller、service、テストを同じフォルダに置く
- 他の機能のテーブルを直接触らず、その機能のserviceを通す
- Spotifyを呼ぶのは `apps/api/src/music/` だけ(`make check` が検査する)
- `app/` の画面は薄く保ち、処理は `features/` に置く
- Webだけ処理が違う場合は `*.web.ts` で分ける

## 将来の拡張(必須要件の完了後)

- **Web版**: `apps/client` から出力する。別アプリは作らない
- **iBeacon**: 実施予定。`apps/client/src/features/beacon/` で受信し、ビーコンのIDをAPIに照会して公開イベントの情報を表示する。ネイティブ機能のためdevelopment buildが必要。Web版は対象外
- iBeaconは案内だけに使う。IDは偽装できるため、投票などの認可の根拠にしない

## 不変条件

1. **正はバックエンド**: 投票数、順序、権限はサーバーで判定する。アプリ側の判定は表示のためだけに使う
2. **更新はRESTのみ**: Socket.IOは変更通知だけに使う。再接続時はRESTで取り直す
3. **競合はDBで防ぐ**: 投票はユーザーと曲の組に一意制約を付ける。プレイリストの変更はトランザクションで直列化し、版番号を上げる
4. **認可は全エンドポイントで行う**: WebSocketのルーム参加時にも同じ認可を行う
5. **ログイン必須が既定**: 公開するエンドポイントだけに `@Public()` を付ける
6. **Spotifyは差し替え可能にする**: `MusicProvider` インターフェース越しにだけ呼ぶ。テストと負荷測定ではモックを使う
7. **Spotify連携はホストだけ**: 参加者にはMusic Roomのアカウントだけを求める。Spotifyのトークンはアプリに渡さない
