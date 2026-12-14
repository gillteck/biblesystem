CREATE OR REPLACE FUNCTION public.bible_index(_translation text)
RETURNS TABLE(book text, book_order integer, chapter integer)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT DISTINCT book, book_order, chapter FROM public.bible_verses
  WHERE translation = _translation ORDER BY book_order, chapter
$$;
REVOKE EXECUTE ON FUNCTION public.bible_index(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bible_index(text) TO authenticated, service_role;
CREATE INDEX IF NOT EXISTS bible_verses_translation_book_chapter_idx ON public.bible_verses (translation, book_order, chapter);