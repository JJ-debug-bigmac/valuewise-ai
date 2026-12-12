create table if not exists products (
  id uuid primary key default gen_random_uuid(), product_id text unique not null,
  name text not null, brand text, category text, price numeric, original_price numeric,
  rating numeric check (rating between 0 and 5), review_count integer default 0,
  description text, specifications jsonb, image_url text, seller text, product_url text,
  updated_at timestamptz default now()
);
create index if not exists products_category_idx on products(category);
create index if not exists products_price_idx on products(price);
create table if not exists search_history (id uuid primary key default gen_random_uuid(), user_query text, extracted_preferences jsonb, created_at timestamptz default now());
create table if not exists comparison_history (id uuid primary key default gen_random_uuid(), compared_products jsonb, created_at timestamptz default now());
