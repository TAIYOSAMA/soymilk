/** ブラウザからサーバーの API を呼ぶ小さな関数。失敗したら例外を投げる */
export async function post<T = unknown>(path: string, body: unknown): Promise<T> {
	const res = await fetch(path, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(body)
	});
	if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
	return res.json();
}
