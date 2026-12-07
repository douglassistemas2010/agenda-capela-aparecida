import { createClient } from "npm:@supabase/supabase-js@2";
import { requestIp, takeSlot } from "../_shared/public-limit.ts";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-region", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: cors });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ status: "invalido" }, 405);
  try {
    const service = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    if (!(await takeSlot(service, "pedido-ip:" + requestIp(req), 5, 600))) return json({ status: "limite" });
    const body = await req.json();
    const name = String(body.name || "").trim(), phone = String(body.phone || "").replace(/\D/g, "");
    if (name.length < 3 || name.length > 120 || !/^\d{10,13}$/.test(phone)) return json({ status: "invalido" });
    if (!(await takeSlot(service, "pedido-fone:" + phone, 1, 86400))) return json({ status: "limite" });
    const short = (v: unknown, n: number) => String(v || "").trim().slice(0, n) || null;
    const { error } = await service.from("membership_requests").insert({ name, phone, address: short(body.address, 200), city: short(body.city, 80), birthday: body.birthday || null, notes: short(body.notes, 300) });
    if (error) throw error;
    return json({ status: "ok" });
  } catch { return json({ status: "erro" }, 500); }
});
