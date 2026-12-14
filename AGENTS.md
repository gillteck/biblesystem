<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- Bound text crossfades for 300ms in the shared renderer without remounting an unchanged design; template changes and explicit editor replay still restart entrance motion, and Cut/reduced-motion bypass text fades.
- Username sign-in maps normalized handles to synthetic auth emails, stores unique handles in profiles, and validates passwords through Cloud Auth; provision confirmed accounts with the admin API rather than embedding credentials or changing global email confirmation.
- Paired scripture frames embed full-screen and lower-third graphics inside the existing live/preview JSON and commit through one broadcast action; output mode selects its complete design so both audiences update in the same revision without extra session rows.
- Automatic text sizing uses DOM measurements and a bounded binary search in the shared renderer, refitting on text, geometry and font loading changes so editor, monitors and output stay consistent without modifying saved designs.
- Animation presets are pure, client-safe motion-only transformations of design JSON; applying a preset never changes content, geometry, layout or assets, and uses the shared renderer for replay and broadcast.
- Output setup generates browser-source links from the configured published broadcast origin, not the editor preview host, so copied links work outside Lovable.
- Template geometry controls use pure percentage screen-edge margin/size conversions at the editor boundary; margins move without resizing and stored designs retain 1920×1080 coordinates to preserve existing overlays and renderer parity.
- The slide editor keeps local bounded design history and uses pure resize/alignment helpers; pointer gestures create one undo step so editing remains predictable.
- Public output contains the shared 1920×1080 stage inside its viewport using uniform scaling and transparent margins; original template coordinates remain unchanged so every output preserves complete overlays without distortion.
- The control desk serializes broadcast actions in click order so preview requests cannot race double-click live activation or revert a later verse.
- Template-level entrance transitions and per-element entrance animations are optional design JSON settings rendered by GraphicStage; editor replay uses the same renderer with animations disabled during editing to preserve broadcast parity and selection stability.
- Broadcast state lives in `broadcast_sessions` (one row per session id); all writes go through `runBroadcastAction` server fn using the pure `applyAction` reducer in `src/lib/graphics.ts` with optimistic `revision` checks — keeps preview/live semantics in one testable place.
- Graphics embed the full template design in live/preview JSON, so public output routes never need template read access.
- `/output/$session` is public and polls `/api/public/output/$session` (live frame only, server-side read); sessions are not anon-readable, so preview and other sessions stay private.
- Roles live in `user_roles` (admin/operator/viewer); first sign-up becomes admin, later ones viewer. RLS uses `is_operator`/`has_role`.
- Bible text comes only from imported `bible_verses`; AI topic finder returns references only.
- The control desk keeps its monitor grid separate from the tab workspace; Scripture contains the verse browser and saved queue, and QuickPanel filters by kind for dedicated tabs — preserves monitor placement while giving verses readable space.
- Monitor previews use a width-capped 16:9 stage inside equal grid columns, removing the cap in fullscreen — keeps desktop monitoring balanced without modifying broadcast output dimensions.
