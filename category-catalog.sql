begin;

insert into public.categories (name, slug) values
  ('Shirts', 'shirts'),
  ('T-Shirts', 't-shirts'),
  ('Jeans', 'jeans'),
  ('Formal Wear', 'formal-wear'),
  ('Casual Wear', 'casual-wear'),
  ('Oversized T-Shirts', 'oversized-t-shirts'),
  ('Hoodies', 'hoodies'),
  ('Jackets', 'jackets'),
  ('Trousers', 'trousers'),
  ('Shorts', 'shorts'),
  ('Track Pants', 'track-pants'),
  ('Caps', 'caps'),
  ('Goggles / Sunglasses', 'goggles-sunglasses'),
  ('Perfumes', 'perfumes'),
  ('Belts', 'belts'),
  ('Wallets', 'wallets'),
  ('Watches', 'watches')
on conflict do nothing;

insert into public.products (
  id, slug, name, category, brand, price, original_price, description,
  images, sizes, colors, stock, sku, is_new, is_best_seller, is_featured
) values
  ('p9','tailored-poplin-shirt','Tailored Poplin Shirt','Formal Wear','RICH LOOK',2799,3499,'Crisp cotton poplin and a clean, tailored profile for sharper days.',array['https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=900&q=85'],array['S','M','L','XL'],array['White','Blue'],14,'RL-FW-009',true,false,true),
  ('p10','weekend-overshirt','Weekend Overshirt','Casual Wear','RICH LOOK',3199,3999,'A relaxed cotton layer with an easy shape and considered utility details.',array['https://images.unsplash.com/photo-1603252109303-2751441dd157?auto=format&fit=crop&w=900&q=85'],array['S','M','L','XL'],array['Sand','Olive'],11,'RL-CW-010',false,true,true),
  ('p11','relaxed-oversized-tee','Relaxed Oversized Tee','Oversized T-Shirts','RICH LOOK',1499,1899,'A roomy, heavyweight cotton tee with a dropped shoulder and soft finish.',array['https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?auto=format&fit=crop&w=900&q=85'],array['S','M','L','XL'],array['Black','Ecru'],22,'RL-OT-011',true,false,true),
  ('p12','essential-fleece-hoodie','Essential Fleece Hoodie','Hoodies','RICH LOOK',3299,4199,'Soft brushed fleece, a structured hood, and a relaxed everyday fit.',array['https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=900&q=85'],array['S','M','L','XL'],array['Charcoal','Cream'],17,'RL-HD-012',true,false,true),
  ('p13','drawstring-cotton-shorts','Drawstring Cotton Shorts','Shorts','RICH LOOK',1799,2299,'Breathable cotton shorts with an adjustable waist and clean finish.',array['https://images.unsplash.com/photo-1562183241-b937e95585b6?auto=format&fit=crop&w=900&q=85'],array['S','M','L','XL'],array['Stone','Navy'],15,'RL-SH-013',false,false,false),
  ('p14','everyday-track-pant','Everyday Track Pant','Track Pants','RICH LOOK',2499,3199,'A tapered track pant in soft, flexible cotton for off-duty comfort.',array['https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&w=900&q=85'],array['S','M','L','XL'],array['Black','Heather Grey'],19,'RL-TP-014',true,false,false),
  ('p15','classic-cotton-cap','Classic Cotton Cap','Caps','RICH LOOK',999,1299,'An understated cotton twill cap with an adjustable back strap.',array['https://images.unsplash.com/photo-1588850561407-ed78c282e89b?auto=format&fit=crop&w=900&q=85'],array['One size'],array['Black','Khaki'],28,'RL-CP-015',true,false,true),
  ('p16','no-01-eau-de-parfum','No. 01 Eau de Parfum','Perfumes','RICH LOOK',2499,2999,'A modern, warm fragrance with a balanced, quietly distinctive finish.',array['https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=900&q=85'],array['50 ml'],array['Clear'],9,'RL-PF-016',true,false,false),
  ('p17','slim-leather-wallet','Slim Leather Wallet','Wallets','RICH LOOK',1699,2199,'A compact leather wallet with a clean profile and considered storage.',array['https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=900&q=85'],array['One size'],array['Black','Brown'],13,'RL-WL-017',false,true,false),
  ('p18','minimal-steel-watch','Minimal Steel Watch','Watches','RICH LOOK',4999,6499,'A clean dial, polished steel case, and a versatile everyday profile.',array['https://images.unsplash.com/photo-1524592094714-0f0654e20314?auto=format&fit=crop&w=900&q=85'],array['One size'],array['Silver'],7,'RL-WT-018',false,true,true)
on conflict do nothing;

update public.products
set category = 'Belts',
    images = array['https://images.unsplash.com/photo-1664286074176-5206ee5dc878?auto=format&fit=crop&w=900&q=85']
where slug = 'everyday-leather-belt'
  and category = 'Accessories'
  and images = array['https://images.unsplash.com/photo-1624222247344-550fb8b2e8c5?auto=format&fit=crop&w=900&q=85'];

update public.products
set category = 'Goggles / Sunglasses'
where slug = 'classic-frame-sunglasses'
  and category = 'Accessories';

commit;
