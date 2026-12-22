-- Black Arrow 3D: reviews for one product (22 Dec 2026).
-- Run once in the Supabase SQL Editor. Safe to run again.
--
-- Uses the existing reviews table: product_id was always there ('service' = shop review).
-- A product review has the product's id (for example 'bambu-lab-a1') and follows the same rules
-- as shop reviews: it starts as 'pending' and only shows after you approve it on the
-- review-admin page; same flood limits; same email to you on every new review.
-- Approved product reviews also count towards the shop rating on /3d/reviews/.

-- Website: review one product. Always starts as 'pending'.
create or replace function public.submit_product_review(
  p_product text, p_name text, p_rating integer, p_comment text, p_lang text, p_photos text[] default '{}'
) returns jsonb language plpgsql security definer set search_path = public as $$
declare pr text := btrim(coalesce(p_product, ''));
        n text := btrim(coalesce(p_name, ''));
        c text := btrim(coalesce(p_comment, ''));
        ph text[] := coalesce(p_photos, '{}');
        f text;
begin
  if pr !~ '^[a-z0-9][a-z0-9-]{1,79}$' or pr = 'service' then
    return jsonb_build_object('ok', false, 'reason', 'invalid'); end if;
  if char_length(n) not between 2 and 40 then
    return jsonb_build_object('ok', false, 'reason', 'name'); end if;
  if p_rating is null or p_rating not between 1 and 5 then
    return jsonb_build_object('ok', false, 'reason', 'rating'); end if;
  if char_length(c) not between 10 and 600 then
    return jsonb_build_object('ok', false, 'reason', 'comment'); end if;
  if p_lang not in ('en', 'ar') then
    return jsonb_build_object('ok', false, 'reason', 'invalid'); end if;
  if coalesce(array_length(ph, 1), 0) > 3 then
    return jsonb_build_object('ok', false, 'reason', 'photos'); end if;
  foreach f in array ph loop
    if f !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$' then
      return jsonb_build_object('ok', false, 'reason', 'photos'); end if;
  end loop;
  if exists (select 1 from public.reviews where name = n and comment = c) then
    return jsonb_build_object('ok', true); end if;
  if not public.rate_hit('review:all', 50, interval '1 day')
     or not public.rate_hit('review:' || public.request_ip(), 3, interval '1 day') then
    return jsonb_build_object('ok', false, 'reason', 'limit'); end if;
  insert into public.reviews (product_id, name, rating, comment, lang, photos)
  values (pr, n, p_rating, c, p_lang, ph);
  return jsonb_build_object('ok', true);
end $$;

-- Website: approved reviews of one product, newest first.
create or replace function public.get_product_reviews(p_product text)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(r order by r.created_at desc), '[]'::jsonb)
  from (
    select name, rating, comment, lang, comment_en, comment_ar, photos, created_at
    from public.reviews
    where status = 'approved' and product_id = p_product
    order by created_at desc
    limit 50
  ) r;
$$;

-- Site build: every approved product review (for the stars Google shows), newest first.
create or replace function public.get_all_product_reviews()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(r order by r.created_at desc), '[]'::jsonb)
  from (
    select product_id, name, rating, comment, lang, comment_en, comment_ar, created_at
    from public.reviews
    where status = 'approved' and product_id <> 'service'
    order by created_at desc
    limit 2000
  ) r;
$$;

grant execute on function public.submit_product_review(text, text, integer, text, text, text[]) to anon, authenticated;
grant execute on function public.get_product_reviews(text) to anon, authenticated;
grant execute on function public.get_all_product_reviews() to anon, authenticated;

-- Review-admin page: also return which product a review is about.
create or replace function public.admin_list_reviews(p_status text default 'pending')
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_review_admin() then raise exception 'not allowed'; end if;
  return (select coalesce(jsonb_agg(r order by r.created_at desc), '[]'::jsonb)
          from (select id, product_id, name, rating, comment, lang, comment_en, comment_ar, photos, status, created_at
                from public.reviews where status = p_status
                order by created_at desc limit 100) r);
end $$;
revoke all on function public.admin_list_reviews(text) from public;
grant execute on function public.admin_list_reviews(text) to authenticated;
