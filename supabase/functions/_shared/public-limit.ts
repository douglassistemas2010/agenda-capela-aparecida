export async function publicBucket(value: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const hash = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
export async function takeSlot(service: any, value: string, max: number, seconds: number) {
  const { data, error } = await service.rpc("take_public_slot", { p_bucket: await publicBucket(value), p_max: max, p_seconds: seconds });
  if (error) throw error;
  return data === true;
}
export const requestIp = (req: Request) => (req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || "unknown").split(",")[0].trim();
