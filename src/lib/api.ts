/** ブラウザからサーバーの API を呼ぶ小さな関数。失敗したら例外を投げる */
async function send<T>(method: 'POST' | 'DELETE', path: string, body: unknown): Promise<T> {
	const res = await fetch(path, {
		method,
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(body)
	});
	if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
	return res.json();
}

export const post = <T = unknown>(path: string, body: unknown) => send<T>('POST', path, body);
export const del = <T = unknown>(path: string, body: unknown) => send<T>('DELETE', path, body);
