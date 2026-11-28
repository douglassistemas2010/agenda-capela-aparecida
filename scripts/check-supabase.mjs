import { readFileSync } from 'node:fs';
const env = Object.fromEntries(readFileSync(new URL('../.env', import.meta.url), 'utf8').trim().split(/\r?\n/).map(line => {
  const i = line.indexOf('=');
  return [line.slice(0, i), line.slice(i + 1)];
}));
if (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY) throw Error('Configure a URL e a chave pública no .env.');
let failed = false;
for (const path of ['/auth/v1/settings', '/rest/v1/events?select=id&limit=1', '/rest/v1/profiles?select=id&limit=1']) {
  const response = await fetch(env.VITE_SUPABASE_URL + path, {headers: {apikey: env.VITE_SUPABASE_ANON_KEY}});
  const body = await response.json();
  const auth = path.startsWith('/auth/');
  const ok = auth ? response.ok && body.external?.email : [401,403].includes(response.status);
  failed ||= !ok;
  console.log(JSON.stringify({path, status: response.status, ok,
    details: auth ? {signupDisabled:body.disable_signup, emailEnabled:body.external?.email, autoconfirm:body.mailer_autoconfirm} : {code:body.code, message:body.message}}));
}
if (failed) process.exitCode = 1;
