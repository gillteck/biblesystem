CREATE OR REPLACE FUNCTION public.bible_books(_translation text)
RETURNS TABLE(book text, book_order integer, chapters integer[])
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT book, min(book_order)::int, array_agg(DISTINCT chapter ORDER BY chapter)
  FROM public.bible_verses WHERE translation = _translation
  GROUP BY book ORDER BY 2
$$;
REVOKE EXECUTE ON FUNCTION public.bible_books(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bible_books(text) TO authenticated, service_role;