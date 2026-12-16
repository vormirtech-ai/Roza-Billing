-- Roza Perfumes: product categories (Perfume, Attar, Essential Oil). Safe to run more than once.
-- Products with no category (or the old "Perfume oil") get one: the Attars group -> Attar, everything else -> Perfume.
update public.products
   set category = case when brand ilike 'attar%' then 'Attar' else 'Perfume' end
 where category is null or btrim(category) = '' or category = 'Perfume oil';

-- Old bill lines get the category of their product (bills keep their own copy, so later product changes don't alter them).
-- The bill trigger is switched off for this one update, so totals, prices, numbers, dates and the "edited" mark stay exactly as they were.
alter table public.bills disable trigger bills_before_write;
update public.bills b
   set items = (select jsonb_agg(
                  case when i ? 'cat' then i
                       else i || jsonb_build_object('cat', coalesce(
                              (select p.category from public.products p
                                where p.id::text = i->>'pid'), 'Perfume')) end)
                  from jsonb_array_elements(b.items) i)
 where exists (select 1 from jsonb_array_elements(b.items) i where not i ? 'cat');
alter table public.bills enable trigger bills_before_write;
