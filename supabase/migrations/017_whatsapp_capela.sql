-- 017 — WhatsApp da capela (29/11/2026).
-- O fiel envia o comprovante do Pix direto no WhatsApp da capela pelo app
-- (conversa com mensagem pronta). Número só com dígitos: 55 + DDD + número.
-- Leitura: membros (settings_read); alteração: Administrador (settings_update).
begin;
alter table public.community_settings add column if not exists whatsapp text
  check (whatsapp is null or whatsapp ~ '^55[0-9]{10,11}$');
commit;
