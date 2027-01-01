.PHONY: help install db migration api client test-e2e check check-fast

help:
	@echo "make install     依存関係を取得"
	@echo "make db          PostgreSQLを起動し、マイグレーションを適用"
	@echo "make migration name=xxx  schema.tsの変更からマイグレーションを生成"
	@echo "make api         APIを起動 (http://localhost:3000/docs)"
	@echo "make client      アプリを起動"
	@echo "make test-e2e    本物のDBを使うテスト"
	@echo "make check       全検査(DBが必要なテストを除く)"
	@echo "make check-fast  テストを除く検査"

install:
	npm ci

db:
	docker compose up -d --wait
	cd apps/api && node --env-file=../../.env ../../node_modules/drizzle-kit/bin.cjs migrate

migration:
	@test -n "$(name)" || { echo "使い方: make migration name=xxx"; exit 1; }
	cd apps/api && npx drizzle-kit generate --name=$(name)

api:
	npm run start:dev --workspace api

client:
	npm start --workspace client

test-e2e:
	node --env-file=.env node_modules/vitest/vitest.mjs run --root apps/api --config vitest.config.e2e.ts

check:
	@node scripts/check.mjs

check-fast:
	@node scripts/check.mjs --fast
