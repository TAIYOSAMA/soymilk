import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	DATABASE_URL: { description: 'SQLite ファイルのパス (例: local.db)' },
	ANTHROPIC_API_KEY: {
		description: 'Claude API のキー。空なら SDK が他の認証情報 (ant auth login など) を探す',
		schema: (value) => value || undefined
	}
});
