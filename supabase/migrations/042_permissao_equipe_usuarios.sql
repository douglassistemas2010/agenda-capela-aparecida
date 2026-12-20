-- 20/12/2026: a Edge Function equipe-usuarios (service_role) não conseguia criar usuário
-- nem gerar senha: "permission denied for table profiles". Devolve só o que ela grava.
grant update on public.profiles to service_role;
grant insert on public.audit_log to service_role;
