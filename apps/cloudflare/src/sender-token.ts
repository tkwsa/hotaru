const encoder = new TextEncoder();

/** 記録の送り元が、決めたトークンを持っているか。長さや一致した文字数を、かかった時間から悟らせない */
export async function hasSenderToken(request: Request, token: string): Promise<boolean> {
  const given = request.headers.get("Authorization") ?? "";
  const [a, b] = await Promise.all([digest(given), digest(`Bearer ${token}`)]);
  let difference = 0;
  for (const [i, byte] of a.entries()) {
    difference |= byte ^ (b[i] ?? 0);
  }
  return difference === 0;
}

async function digest(text: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(text)));
}
