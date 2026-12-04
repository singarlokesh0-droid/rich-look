"use client";

import Link from "next/link";
import { Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ProductCard } from "@/components/product-card";
import { getProductCategory, shopCategories, products as starterProducts, type Product } from "@/lib/products";
import { getSupabase } from "@/lib/supabase";
import { mapDatabaseProduct } from "@/lib/product-mapping";

const categoryLinks = [
  { name: "Shop all", slug: "" },
  { name: "New Arrivals", slug: "new-arrivals" },
  { name: "Men's Clothing", slug: "mens-clothing" },
  { name: "Accessories", slug: "accessories" },
  ...shopCategories.map(({ name, slug }) => ({ name, slug }))
];

function matchesCategory(product: Product, slug?: string) {
  if (!slug) return true;
  const productCategory = getProductCategory(product).toLowerCase();
  if (slug === "new-arrivals") return product.is_new;
  if (slug === "new-shirts") return productCategory === "shirts" && product.is_new;
  if (slug === "mens-clothing") return productCategory !== "accessories" && !shopCategories.some(item => item.group === "Accessories" && item.name.toLowerCase() === productCategory);
  if (slug === "accessories") return productCategory === "accessories" || shopCategories.some(item => item.group === "Accessories" && item.name.toLowerCase() === productCategory);
  if (slug === "sunglasses") return productCategory === "goggles / sunglasses";
  const category = shopCategories.find(item => item.slug === slug);
  return productCategory === (category?.name ?? slug.replace(/-/g, " ")).toLowerCase();
}

export function ProductBrowser({ category }: { category?: string }) {
  const [inventory, setInventory] = useState(starterProducts);
  const [categoryNames, setCategoryNames] = useState(categoryLinks.map(item => item.name));
  const [sort, setSort] = useState("newest");
  const [maxPrice, setMaxPrice] = useState(Number.POSITIVE_INFINITY);
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    setLoading(true);
    void supabase.from("products").select("*").eq("active", true).then(({ data, error: resultError }) => {
      if (resultError) {
        console.error("Could not load collection inventory.", resultError);
        setError("Live inventory could not be loaded. Showing the collection preview.");
      } else {
        setInventory((data ?? []).map(row => mapDatabaseProduct(row as Parameters<typeof mapDatabaseProduct>[0])));
      }
      setLoading(false);
    });
    void supabase.from("categories").select("name,slug").order("name").then(({ data, error: categoryError }) => {
      if (categoryError) {
        console.error("Could not load filter categories.", categoryError);
        return;
      }
      setCategoryNames(Array.from(new Set([...categoryLinks.map(item => item.name), ...(data ?? []).map(item => item.name)])));
    });
  }, []);

  const categoryInventory = useMemo(
    () => inventory.filter(product => matchesCategory(product, category)),
    [category, inventory]
  );
  const visible = useMemo(() => {
    let result = categoryInventory.filter(product =>
      product.price <= maxPrice
      && (!size || product.sizes.includes(size))
      && (!color || product.colors.includes(color))
      && (!query.trim() || `${product.name} ${getProductCategory(product)} ${product.brand} ${product.description}`.toLowerCase().includes(query.trim().toLowerCase()))
    );
    if (sort === "low-price") result = [...result].sort((a, b) => a.price - b.price);
    if (sort === "high-price") result = [...result].sort((a, b) => b.price - a.price);
    if (sort === "popularity") result = [...result].sort((a, b) =>
      Number(b.is_best_seller) - Number(a.is_best_seller) || Number(b.is_featured) - Number(a.is_featured)
    );
    if (sort === "newest") result = [...result].sort((a, b) => {
      const dateDifference = Date.parse(b.createdAt ?? "") - Date.parse(a.createdAt ?? "");
      if (Number.isFinite(dateDifference) && dateDifference !== 0) return dateDifference;
      return Number(b.is_new) - Number(a.is_new) || Number(b.id.replace(/\D/g, "")) - Number(a.id.replace(/\D/g, ""));
    });
    return result;
  }, [categoryInventory, maxPrice, query, size, color, sort]);

  const priceCeiling = Math.max(...categoryInventory.map(item => item.price), 1000);
  const sizes = Array.from(new Set(categoryInventory.flatMap(item => item.sizes))).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const colors = Array.from(new Set(categoryInventory.flatMap(item => item.colors))).sort((a, b) => a.localeCompare(b));
  const filtersActive = Boolean(query || size || color || Number.isFinite(maxPrice));

  function resetFilters() {
    setQuery("");
    setSize("");
    setColor("");
    setMaxPrice(Number.POSITIVE_INFINITY);
    setSort("newest");
  }

  return <div className="shop-layout collection-layout">
    <aside className="filters collection-filters">
      <h3>Browse collection</h3>
      <div className="filter-group category-filter-list">
        {categoryNames.map(name => {
          const link = categoryLinks.find(item => item.name === name);
          const slug = link?.slug ?? name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
          return <Link href={slug ? `/shop/${slug}` : "/shop"} key={name}>{name}</Link>;
        })}
      </div>
      <div className="filter-group">
        <label htmlFor="price-filter">Maximum price · ₹{Number.isFinite(maxPrice) ? maxPrice.toLocaleString("en-IN") : priceCeiling.toLocaleString("en-IN")}</label>
        <input id="price-filter" type="range" min="0" max={priceCeiling} step="100" value={Math.min(maxPrice, priceCeiling)} onChange={event => setMaxPrice(Number(event.target.value))} />
      </div>
      <div className="filter-group">
        <label htmlFor="size-filter">Size</label>
        <select id="size-filter" value={size} onChange={event => setSize(event.target.value)}>
          <option value="">All sizes</option>{sizes.map(item => <option key={item}>{item}</option>)}
        </select>
      </div>
      <div className="filter-group">
        <label htmlFor="color-filter">Colour</label>
        <select id="color-filter" value={color} onChange={event => setColor(event.target.value)}>
          <option value="">All colours</option>{colors.map(item => <option key={item}>{item}</option>)}
        </select>
      </div>
      {filtersActive && <button className="filter-reset" type="button" onClick={resetFilters}>Clear filters <X size={13} /></button>}
    </aside>
    <div className="collection-results">
      <div className="toolbar collection-toolbar">
        <span aria-live="polite">{loading ? "Updating collection…" : `${visible.length} ${visible.length === 1 ? "piece" : "pieces"}`}{error && <span title={error}> · Preview</span>}</span>
        <label className="collection-search">
          <Search size={16} />
          <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search this collection" aria-label="Search this collection" />
          {query && <button type="button" aria-label="Clear collection search" onClick={() => setQuery("")}><X size={14} /></button>}
        </label>
        <select className="sort-select" aria-label="Sort products" value={sort} onChange={event => setSort(event.target.value)}>
          <option value="newest">Newest</option>
          <option value="low-price">Price: Low to High</option>
          <option value="high-price">Price: High to Low</option>
          <option value="popularity">Popularity</option>
        </select>
      </div>
      {visible.length
        ? <div className="product-grid shop">{visible.map(product => <ProductCard key={product.id} product={product} />)}</div>
        : <div className="empty-state collection-empty">
          <h2>{loading ? "Finding your next favourite." : "Nothing in this edit just yet."}</h2>
          <p>{loading ? "We’re refreshing the collection." : "Try another search or clear your filters to see the full collection."}</p>
          {!loading && <button className="button button-outline" type="button" onClick={resetFilters}>Clear filters</button>}
        </div>}
    </div>
  </div>;
}
