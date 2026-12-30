import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from "jose";

export type AccessOptions = {
  /** https://<team>.cloudflareaccess.com */
  teamDomain: string;
  aud: string;
  /** 署名の鍵。省くと teamDomain から取る */
  keys?: JWTVerifyGetKey;
};

const remoteKeys = new Map<string, JWTVerifyGetKey>();

/** 取った鍵を使い回すため、同じチームには同じものを返す */
function keysOf(teamDomain: string): JWTVerifyGetKey {
  let keys = remoteKeys.get(teamDomain);
  if (keys === undefined) {
    keys = createRemoteJWKSet(new URL("/cdn-cgi/access/certs", teamDomain));
    remoteKeys.set(teamDomain, keys);
  }
  return keys;
}

/** Cloudflare Access を通ってきたか。Access を通らない URL から来た人は、署名を持っていない */
export async function passedAccess(request: Request, options: AccessOptions): Promise<boolean> {
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (token === null) {
    return false;
  }
  try {
    await jwtVerify(token, options.keys ?? keysOf(options.teamDomain), {
      issuer: options.teamDomain,
      audience: options.aud,
    });
    return true;
  } catch (error) {
    // 設定の間違いも、ここに来る
    console.warn("Cloudflare Access token refused", error);
    return false;
  }
}
