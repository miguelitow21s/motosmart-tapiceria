-- 018: cierra la última escritura pública y acelera los frenos contra abusos.
-- Ejecutar después de la 017. Idempotente y segura sobre producción con datos.
--
-- 1) custom_orders: la tienda ya no la usa (los pedidos viven en `orders`,
--    migración 016), pero la llave pública todavía podía insertar filas de
--    hasta 4 KB sin límite y llenar la base. Se cierra del todo.
-- 2) Índices para los frenos por IP del login y de las estadísticas: cada
--    petición cuenta los intentos recientes de esa IP.

drop policy if exists "user create custom order" on public.custom_orders;
revoke insert, update, delete on public.custom_orders from anon, authenticated;

create index if not exists idx_login_attempts_ip_created on public.login_attempts (ip, created_at desc);
create index if not exists idx_login_attempts_email_created on public.login_attempts (email, created_at desc);
create index if not exists idx_analytics_ip_created on public.analytics_events (ip, created_at desc);
