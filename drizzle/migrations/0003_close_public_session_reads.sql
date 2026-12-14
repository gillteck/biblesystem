DROP POLICY IF EXISTS "public outputs read sessions" ON public.broadcast_sessions;
REVOKE SELECT ON public.broadcast_sessions FROM anon;