-- 08/12/2026 — Verificador de segurança do Supabase (function_search_path_mutable).
-- As três funções usam só funções nativas (nenhuma tabela), então o search_path vazio
-- é seguro e impede que um objeto com o mesmo nome em outro schema seja usado no lugar.
alter function public.cpf_valid(text) set search_path = '';
alter function public.protect_staff_columns() set search_path = '';
alter function public.fiel_access_temp_clear() set search_path = '';
