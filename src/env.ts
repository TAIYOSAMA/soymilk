import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	DATABASE_URL: { description: 'SQLite ファイルのパス (例: local.db)' },
	ANTHROPIC_API_KEY: {
		description: 'Claude API のキー。空なら SDK が他の認証情報 (ant auth login など) を探す',
		schema: (value) => value || undefined
	},
	AUDIO_DIR: {
		description: '音読のお手本の音声ファイルを置くフォルダ (初期値: audio)',
		schema: (value) => value || 'audio'
	},
	MODEL_CACHE_DIR: {
		description: '読み上げモデル (Kokoro) をダウンロードして置くフォルダ (初期値: .cache/models)',
		schema: (value) => value || '.cache/models'
	}
});
