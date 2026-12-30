export async function read(request: Request, max: number) {
  if (!request.body || Number(request.headers.get("content-length")) > max)
    return null;
  const reader = request.body.getReader(),
    chunks: Buffer[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}
