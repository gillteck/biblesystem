DROP POLICY IF EXISTS "outputs read sessions" ON public.broadcast_sessions;
CREATE POLICY "public outputs read sessions" ON public.broadcast_sessions FOR SELECT TO anon USING (true);
CREATE POLICY "team reads sessions" ON public.broadcast_sessions FOR SELECT TO authenticated
  USING (public.is_operator(auth.uid()) OR public.has_role(auth.uid(), 'viewer'));

DROP POLICY IF EXISTS "Signed in can read template assets" ON storage.objects;
CREATE POLICY "Operators read template assets" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'template-assets' AND public.is_operator(auth.uid()));