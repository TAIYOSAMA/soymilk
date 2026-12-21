# soymilk

毎日1本、AI が作った英文を読んで、わからない単語をタップする英語リーディングアプリ。
仕様は [english-reader-spec.md](english-reader-spec.md)。

## 開発

```sh
nix develop          # Node などが入ったシェルに入る
npm install
cp .env.example .env # ANTHROPIC_API_KEY を書く
npm run dev
```

- DB (SQLite) は起動時に `drizzle/` のマイグレーションが自動で当たる。
- スキーマ (`src/lib/server/db/schema.ts`) を変えたら `npm run db:generate` でマイグレーションを作る。
- `npm run check` で型チェック。
