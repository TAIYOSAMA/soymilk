import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter()
		})
	],
	// 読み上げ (Kokoro) のパッケージは大きく、ネイティブのライブラリ (onnxruntime-node) も含むので、
	// Vite にまとめさせず、Node がそのまま node_modules から読み込むようにする
	ssr: {
		external: ['kokoro-js', '@huggingface/transformers', 'onnxruntime-node'],
		optimizeDeps: { exclude: ['kokoro-js', '@huggingface/transformers', 'onnxruntime-node'] }
	},
	optimizeDeps: { exclude: ['kokoro-js', '@huggingface/transformers', 'onnxruntime-node'] }
});
