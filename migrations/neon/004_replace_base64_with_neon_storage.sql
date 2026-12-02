-- ============================================================================
-- Neon Migration 004: Substituir 68 imagens Base64 (~42 MB) por URLs do Neon Storage
-- Pré-requisito: enviar os 68 arquivos b64_* de storage_recovered/ ao bucket 'products'
--   node scripts/sync_storage_to_neon.mjs --only-b64
-- 100% seguro e idempotente: só atualiza registros que ainda tenham 'data:image%'.
-- ============================================================================
BEGIN;

-- [tabacaria] Gás butano 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_28e6c95f-a392-4b62-a97d-ef1cffa24945.jpg', images = '{}'::text[] WHERE id = '28e6c95f-a392-4b62-a97d-ef1cffa24945' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Baly Morango é pêssego 2L
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_b038b1bc-c0c5-4722-9ccf-f1ded61c37bb.jpg', images = '{}'::text[] WHERE id = 'b038b1bc-c0c5-4722-9ccf-f1ded61c37bb' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Taxa motoboy 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_531b6a5d-3c43-4e5d-a281-474c6adece40.png', images = '{}'::text[] WHERE id = '531b6a5d-3c43-4e5d-a281-474c6adece40' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Baly Melancia 2L
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_51bc3567-8f1e-4e06-b8d2-0e5dbc54648f.jpg', images = '{}'::text[] WHERE id = '51bc3567-8f1e-4e06-b8d2-0e5dbc54648f' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Caixa com 12 gás Sadhu 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_f964fb11-5115-47e6-82ba-1b2a01d206a0.webp', images = '{}'::text[] WHERE id = 'f964fb11-5115-47e6-82ba-1b2a01d206a0' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Gás Sadhu 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_6c4a13fb-40e1-481f-aa53-508a8af62e9c.webp', images = '{}'::text[] WHERE id = '6c4a13fb-40e1-481f-aa53-508a8af62e9c' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Litro de catuaba 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_0e83c696-7760-473f-b5f7-daa4a6c4322f.jpg', images = '{}'::text[] WHERE id = '0e83c696-7760-473f-b5f7-daa4a6c4322f' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Baly tropical 2L
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_2370bd42-a696-44ab-a952-c6e73831ef70.jpg', images = '{}'::text[] WHERE id = '2370bd42-a696-44ab-a952-c6e73831ef70' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Combo Whisky Gold Label 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_a1d00e82-5882-4af3-a0b0-cee816c1dc22.png', images = '{}'::text[] WHERE id = 'a1d00e82-5882-4af3-a0b0-cee816c1dc22' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Garfinho com furador 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_0339e8b0-c29a-48ea-8f76-54e56d900fd4.png', images = '{}'::text[] WHERE id = '0339e8b0-c29a-48ea-8f76-54e56d900fd4' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Red Bull Tradicional 250ml
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_b9319d65-01bc-4268-83c0-f1144b3ce973.jpg', images = '{}'::text[] WHERE id = 'b9319d65-01bc-4268-83c0-f1144b3ce973' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Case SADHU Tamanho médio Diversas cores 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_7c5fd473-886c-4d4f-8e6c-349b0191857c.webp', images = '{}'::text[] WHERE id = '7c5fd473-886c-4d4f-8e6c-349b0191857c' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Red Bull morango e pêssego 250ml
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_2142ab3f-3800-4e11-8509-a7237655770a.jpg', images = '{}'::text[] WHERE id = '2142ab3f-3800-4e11-8509-a7237655770a' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Red Bull Melancia 250ml
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_7d1a6645-d851-43ca-91ee-95351e205e9a.jpg', images = '{}'::text[] WHERE id = '7d1a6645-d851-43ca-91ee-95351e205e9a' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Red Bull Cereja 250ml
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_003bb57e-4859-4384-9134-55c80a881c3c.jpg', images = '{}'::text[] WHERE id = '003bb57e-4859-4384-9134-55c80a881c3c' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Caixa de acrema HBT
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_c2a42306-f26b-49a9-82a1-1786bf007928.webp', images = '{}'::text[] WHERE id = 'c2a42306-f26b-49a9-82a1-1786bf007928' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Fardo Heineken C/24 330ml
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_73dfe686-10f6-4742-a088-7064acb1a84a.webp', images = '{}'::text[] WHERE id = '73dfe686-10f6-4742-a088-7064acb1a84a' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Fardo coca cola 2L
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_79990676-6cee-4132-9193-5fb559e5994c.jpg', images = '{}'::text[] WHERE id = '79990676-6cee-4132-9193-5fb559e5994c' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Pinga Velho Barreiro 910ml - Vasilhame Incluso
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_09f42d78-72a8-4b31-828d-80158806810a.webp', images = '{}'::text[] WHERE id = '09f42d78-72a8-4b31-828d-80158806810a' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Black Blend Whisky 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_abcc5aea-46e4-4ed0-a54c-9a495cceeb2e.webp', images = '{}'::text[] WHERE id = 'abcc5aea-46e4-4ed0-a54c-9a495cceeb2e' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Cachaça 51 965ml - Vasilhame Incluso
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_4209e8e2-c576-45ff-b2c6-c96321ab386a.webp', images = '{}'::text[] WHERE id = '4209e8e2-c576-45ff-b2c6-c96321ab386a' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Gin Eternity 900ml
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_f02639dc-315e-4b1d-9738-bb56d1557d28.webp', images = '{}'::text[] WHERE id = 'f02639dc-315e-4b1d-9738-bb56d1557d28' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Chopp De Vinho Draft 600ml
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_02de0000-ea9c-4760-8d77-f2087c24df39.webp', images = '{}'::text[] WHERE id = '02de0000-ea9c-4760-8d77-f2087c24df39' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Cigarro DUNHILL
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_6da58707-6cb7-4fcc-8d26-c04cbfaf4794.png', images = '{}'::text[] WHERE id = '6da58707-6cb7-4fcc-8d26-c04cbfaf4794' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Tubet Sadhu para seda longa 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_1998ad41-1f1d-48c7-9abc-66bf7cdf6ecf.webp', images = '{}'::text[] WHERE id = '1998ad41-1f1d-48c7-9abc-66bf7cdf6ecf' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Abafador de narguilé 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_7f59158b-22db-4355-aef2-f53812416871.png', images = '{}'::text[] WHERE id = '7f59158b-22db-4355-aef2-f53812416871' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Tabaco bolado tradicional 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_8f8633fb-a15c-418d-b9e2-1e050bc89827.png', images = '{}'::text[] WHERE id = '8f8633fb-a15c-418d-b9e2-1e050bc89827' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Piteira papelito mega longa 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_834518fa-07e7-46f9-8e16-431c0d9b7c75.webp', images = '{}'::text[] WHERE id = '834518fa-07e7-46f9-8e16-431c0d9b7c75' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Tanqueray Royale BlackCurrant 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_d4da040a-69b0-4b04-8498-831c9fbc44ba.jpg', images = '{}'::text[] WHERE id = 'd4da040a-69b0-4b04-8498-831c9fbc44ba' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Fardo Coca Cola C/ 12un 350ml
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_55ef6819-6474-4ee7-bc7c-43b47632d669.jpg', images = '{}'::text[] WHERE id = '55ef6819-6474-4ee7-bc7c-43b47632d669' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Terra tombada 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_374dc963-4b79-4e4f-8e94-ec903a592850.webp', images = '{}'::text[] WHERE id = '374dc963-4b79-4e4f-8e94-ec903a592850' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Pac de adalya love 66 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_29dc4730-aad8-4a06-9b8c-b6ad06329d9d.jpg', images = '{}'::text[] WHERE id = '29dc4730-aad8-4a06-9b8c-b6ad06329d9d' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Fardo Coca Cola 2l Gelada
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_7ef3026c-7e97-4e98-b4d2-3e1cc2d74fbd.webp', images = '{}'::text[] WHERE id = '7ef3026c-7e97-4e98-b4d2-3e1cc2d74fbd' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Combo Whisky Ballantine’s
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_6b6732d9-fb81-408e-89da-62ea5b94c87e.png', images = '{}'::text[] WHERE id = '6b6732d9-fb81-408e-89da-62ea5b94c87e' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Combo Jim Beam Trad.
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_bb3982e9-7b9e-45a9-a1bf-4c18c30b214f.png', images = '{}'::text[] WHERE id = 'bb3982e9-7b9e-45a9-a1bf-4c18c30b214f' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Combo Jim Beam Maçã Verde
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_c45d5eb2-c1a6-4fff-9ba6-39aa6b7db764.png', images = '{}'::text[] WHERE id = 'c45d5eb2-c1a6-4fff-9ba6-39aa6b7db764' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Piteira mega large 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_e38ce1eb-2f96-4b9e-a5fa-a93d28a89ee6.webp', images = '{}'::text[] WHERE id = 'e38ce1eb-2f96-4b9e-a5fa-a93d28a89ee6' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Caixa maçarico Sadhu 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_457002a8-3986-46c5-a084-3550d87d0a57.webp', images = '{}'::text[] WHERE id = '457002a8-3986-46c5-a084-3550d87d0a57' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Combo Whisky Cavalo Branco
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_bddf9940-d9e5-4636-9f83-bc6fe223705a.png', images = '{}'::text[] WHERE id = 'bddf9940-d9e5-4636-9f83-bc6fe223705a' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Combo Double Black Label
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_7768041b-b471-4201-968f-a70be80b9f2b.png', images = '{}'::text[] WHERE id = '7768041b-b471-4201-968f-a70be80b9f2b' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Combo Whisky Red Label
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_7087d1af-7010-4afa-ba70-e2a449fbfa40.png', images = '{}'::text[] WHERE id = '7087d1af-7010-4afa-ba70-e2a449fbfa40' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Combo Absolut raspberry 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_0f822587-90f7-457b-a098-20b360c7785c.png', images = '{}'::text[] WHERE id = '0f822587-90f7-457b-a098-20b360c7785c' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Carvão 7kg
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_36d3e3c4-1880-4e5a-958c-df0fd38dfc85.png', images = '{}'::text[] WHERE id = '36d3e3c4-1880-4e5a-958c-df0fd38dfc85' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Gelo 3kg
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_7ea48fbf-f07a-470b-bb0d-01905999abee.jpg', images = '{}'::text[] WHERE id = '7ea48fbf-f07a-470b-bb0d-01905999abee' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Carvão 2kg
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_1aea5ffa-cc07-4fa7-9ae4-464af8611aa2.png', images = '{}'::text[] WHERE id = '1aea5ffa-cc07-4fa7-9ae4-464af8611aa2' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Cerveja Spaten 600ml
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_7841cd37-84d1-4cf3-a9ef-83f0b9d805d1.jpg', images = '{}'::text[] WHERE id = '7841cd37-84d1-4cf3-a9ef-83f0b9d805d1' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Brahma litrão 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_be584db0-b8ba-47ed-9cb5-f8f7e8a02253.jpg', images = '{}'::text[] WHERE id = 'be584db0-b8ba-47ed-9cb5-f8f7e8a02253' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Cerveja Eisenbahn 350ml
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_0a6decde-2d3f-4824-a519-13e72f9dbaf7.webp', images = '{}'::text[] WHERE id = '0a6decde-2d3f-4824-a519-13e72f9dbaf7' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Fardo Cerveja Eisenbahn 350ml c/12un
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_8856df6d-c2b5-412c-a855-1c3bd9a291fe.webp', images = '{}'::text[] WHERE id = '8856df6d-c2b5-412c-a855-1c3bd9a291fe' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Vaso Para narguilé 35cm 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_ee581381-6b10-4989-aa22-8bd57e4b3404.png', images = '{}'::text[] WHERE id = 'ee581381-6b10-4989-aa22-8bd57e4b3404' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Alumínio stan caixa com 50 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_013f1495-745d-4e92-a8ae-a42d6ea58f9c.jpg', images = '{}'::text[] WHERE id = '013f1495-745d-4e92-a8ae-a42d6ea58f9c' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Red bul pac com 24 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_190cf5ea-7c3d-4ee9-8177-f4cd0ec9234d.jpg', images = '{}'::text[] WHERE id = '190cf5ea-7c3d-4ee9-8177-f4cd0ec9234d' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Pérgola suave 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_d9e85913-ed3f-41fd-84ae-de24745d2d9a.jpg', images = '{}'::text[] WHERE id = 'd9e85913-ed3f-41fd-84ae-de24745d2d9a' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Licor 1985 dos copao 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_7271a998-e264-4fe4-a795-2104369e6a1a.webp', images = '{}'::text[] WHERE id = '7271a998-e264-4fe4-a795-2104369e6a1a' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Papelito tradicional com 50 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_4376192e-1775-4bc4-8389-e16b6a9982f2.webp', images = '{}'::text[] WHERE id = '4376192e-1775-4bc4-8389-e16b6a9982f2' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Mangueira de silicone anti chamas 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_ce4d7d7c-0e4a-4f86-a0e3-b24ed3e47c1f.webp', images = '{}'::text[] WHERE id = 'ce4d7d7c-0e4a-4f86-a0e3-b24ed3e47c1f' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Gelo 5kg
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_0ca3c9f4-f568-4f44-a979-e7a3721feb8f.webp', images = '{}'::text[] WHERE id = '0ca3c9f4-f568-4f44-a979-e7a3721feb8f' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Coca cola 2L
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_d543525f-5b97-4811-93b2-8ca8eb0daa96.jpg', images = '{}'::text[] WHERE id = 'd543525f-5b97-4811-93b2-8ca8eb0daa96' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Cuia guru spirit com 12 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_6a5f1cc5-ce65-4714-b9f8-f19312d8fbd5.webp', images = '{}'::text[] WHERE id = '6a5f1cc5-ce65-4714-b9f8-f19312d8fbd5' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Antártica litro caixa com 12 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_53bde223-f8df-494c-b8a9-9992878fb4ff.jpg', images = '{}'::text[] WHERE id = '53bde223-f8df-494c-b8a9-9992878fb4ff' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Papelito brow 50 livretos seda ultra fina 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_9adacf28-b95a-43f7-a976-72a603c09414.webp', images = '{}'::text[] WHERE id = '9adacf28-b95a-43f7-a976-72a603c09414' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Papelito longa brow 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_eb4b7b57-0bcd-4fee-847d-877678be6d5d.webp', images = '{}'::text[] WHERE id = 'eb4b7b57-0bcd-4fee-847d-877678be6d5d' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Fardo Império C/15 350ML
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_b0db0a61-79a3-4a22-8116-d27560e33539.jpg', images = '{}'::text[] WHERE id = 'b0db0a61-79a3-4a22-8116-d27560e33539' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Tabaco bolado 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_a6f027b9-5878-4eb8-9ad6-606c8f186ac7.jpg', images = '{}'::text[] WHERE id = 'a6f027b9-5878-4eb8-9ad6-606c8f186ac7' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Cartela de bic P 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_490bc9f2-ba60-4059-a869-0138b0bd04e2.jpg', images = '{}'::text[] WHERE id = '490bc9f2-ba60-4059-a869-0138b0bd04e2' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Papelito longa tradicional 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_508ae253-99b1-499a-8a0f-b8884e35d431.webp', images = '{}'::text[] WHERE id = '508ae253-99b1-499a-8a0f-b8884e35d431' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [tabacaria] Pac Zomo Strong com 10 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/tabacaria/b64_ce224956-789c-4d8d-b514-81e4c9848fa6.png', images = '{}'::text[] WHERE id = 'ce224956-789c-4d8d-b514-81e4c9848fa6' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');
-- [adega] Red bul morango pêssego pac com 24 
UPDATE public.products SET image = 'https://br-weathered-wildflower-be1uwuyz.storage.c-9.us-east-2.aws.neon.tech/products/adega/b64_2a7277b1-2a95-4dd4-855e-e06039c269b9.webp', images = '{}'::text[] WHERE id = '2a7277b1-2a95-4dd4-855e-e06039c269b9' AND (image LIKE 'data:image%' OR images::text LIKE '%data:image%');

COMMIT;
