export type Product = {
  id: string;
  slug: string;
  name: string;
  category: string;
  brand: string;
  price: number;
  originalPrice: number;
  description: string;
  images: string[];
  sizes: string[];
  colors: string[];
  stock: number;
  sku: string;
  is_new: boolean;
  is_best_seller: boolean;
  is_featured: boolean;
  active: boolean;
  createdAt?: string;
};

export const products: Product[] = [
  { id: "p1", slug: "the-signature-oxford", name: "The Signature Oxford", category: "Shirts", brand: "RICH LOOK MEN'S COLLECTION", price: 2499, originalPrice: 3299, description: "An easy, polished essential cut from breathable cotton with a considered, relaxed fit.", images: ["https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=900&q=85"], sizes: ["S", "M", "L", "XL"], colors: ["Ivory", "Sky"], stock: 18, sku: "RL-SH-001", is_new: true, is_best_seller: true, is_featured: true, active: true },
  { id: "p2", slug: "everyday-weight-tee", name: "Everyday Weight Tee", category: "T-Shirts", brand: "RICH LOOK MEN'S COLLECTION", price: 1199, originalPrice: 1599, description: "A substantial cotton jersey tee, designed for the everyday uniform.", images: ["https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=85"], sizes: ["S", "M", "L", "XL"], colors: ["White", "Black"], stock: 32, sku: "RL-TS-002", is_new: true, is_best_seller: false, is_featured: true, active: true },
  { id: "p3", slug: "straight-leg-denim", name: "Straight Leg Denim", category: "Jeans", brand: "RICH LOOK MEN'S COLLECTION", price: 2899, originalPrice: 3899, description: "Modern straight-leg denim in a versatile, softly washed indigo.", images: ["https://images.unsplash.com/photo-1542272604-787c3835535d?auto=format&fit=crop&w=900&q=85"], sizes: ["30", "32", "34", "36"], colors: ["Indigo"], stock: 12, sku: "RL-DN-003", is_new: false, is_best_seller: true, is_featured: true, active: true },
  { id: "p4", slug: "relaxed-linen-shirt", name: "Relaxed Linen Shirt", category: "Shirts", brand: "RICH LOOK MEN'S COLLECTION", price: 2199, originalPrice: 2899, description: "Lightweight linen blend with a relaxed profile for warmer days.", images: ["https://images.unsplash.com/photo-1603252109303-2751441dd157?auto=format&fit=crop&w=900&q=85"], sizes: ["S", "M", "L", "XL"], colors: ["Sand", "White"], stock: 8, sku: "RL-SH-004", is_new: true, is_best_seller: false, is_featured: false, active: true },
  { id: "p5", slug: "city-weekender-jacket", name: "City Weekender Jacket", category: "Jackets", brand: "RICH LOOK MEN'S COLLECTION", price: 4299, originalPrice: 5499, description: "A clean-lined layer with practical details and a refined matte finish.", images: ["https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=85"], sizes: ["M", "L", "XL"], colors: ["Olive", "Black"], stock: 6, sku: "RL-JK-005", is_new: false, is_best_seller: false, is_featured: true, active: true },
  { id: "p6", slug: "everyday-leather-belt", name: "Everyday Leather Belt", category: "Belts", brand: "RICH LOOK MEN'S COLLECTION", price: 1499, originalPrice: 1999, description: "A timeless leather belt finished with a brushed metal buckle.", images: ["https://images.unsplash.com/photo-1664286074176-5206ee5dc878?auto=format&fit=crop&w=900&q=85"], sizes: ["32", "34", "36", "38"], colors: ["Tan", "Black"], stock: 20, sku: "RL-AC-006", is_new: false, is_best_seller: true, is_featured: true, active: true },
  { id: "p7", slug: "relaxed-utility-trouser", name: "Relaxed Utility Trouser", category: "Trousers", brand: "RICH LOOK MEN'S COLLECTION", price: 2699, originalPrice: 3499, description: "A relaxed, versatile trouser with a clean drape and everyday utility.", images: ["https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&w=900&q=85"], sizes: ["30", "32", "34", "36"], colors: ["Stone", "Black"], stock: 16, sku: "RL-TR-007", is_new: true, is_best_seller: false, is_featured: false, active: true },
  { id: "p8", slug: "classic-frame-sunglasses", name: "Classic Frame Sunglasses", category: "Goggles / Sunglasses", brand: "RICH LOOK MEN'S COLLECTION", price: 1899, originalPrice: 2499, description: "An understated acetate frame with UV-protective lenses.", images: ["https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=900&q=85"], sizes: ["One size"], colors: ["Tortoise", "Black"], stock: 14, sku: "RL-AC-008", is_new: true, is_best_seller: false, is_featured: true, active: true },
  { id: "p9", slug: "tailored-poplin-shirt", name: "Tailored Poplin Shirt", category: "Formal Wear", brand: "RICH LOOK MEN'S COLLECTION", price: 2799, originalPrice: 3499, description: "Crisp cotton poplin and a clean, tailored profile for sharper days.", images: ["https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=900&q=85"], sizes: ["S", "M", "L", "XL"], colors: ["White", "Blue"], stock: 14, sku: "RL-FW-009", is_new: true, is_best_seller: false, is_featured: true, active: true },
  { id: "p10", slug: "weekend-overshirt", name: "Weekend Overshirt", category: "Casual Wear", brand: "RICH LOOK MEN'S COLLECTION", price: 3199, originalPrice: 3999, description: "A relaxed cotton layer with an easy shape and considered utility details.", images: ["https://images.unsplash.com/photo-1603252109303-2751441dd157?auto=format&fit=crop&w=900&q=85"], sizes: ["S", "M", "L", "XL"], colors: ["Sand", "Olive"], stock: 11, sku: "RL-CW-010", is_new: false, is_best_seller: true, is_featured: true, active: true },
  { id: "p11", slug: "relaxed-oversized-tee", name: "Relaxed Oversized Tee", category: "Oversized T-Shirts", brand: "RICH LOOK MEN'S COLLECTION", price: 1499, originalPrice: 1899, description: "A roomy, heavyweight cotton tee with a dropped shoulder and soft finish.", images: ["https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?auto=format&fit=crop&w=900&q=85"], sizes: ["S", "M", "L", "XL"], colors: ["Black", "Ecru"], stock: 22, sku: "RL-OT-011", is_new: true, is_best_seller: false, is_featured: true, active: true },
  { id: "p12", slug: "essential-fleece-hoodie", name: "Essential Fleece Hoodie", category: "Hoodies", brand: "RICH LOOK MEN'S COLLECTION", price: 3299, originalPrice: 4199, description: "Soft brushed fleece, a structured hood, and a relaxed everyday fit.", images: ["https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=900&q=85"], sizes: ["S", "M", "L", "XL"], colors: ["Charcoal", "Cream"], stock: 17, sku: "RL-HD-012", is_new: true, is_best_seller: false, is_featured: true, active: true },
  { id: "p13", slug: "drawstring-cotton-shorts", name: "Drawstring Cotton Shorts", category: "Shorts", brand: "RICH LOOK MEN'S COLLECTION", price: 1799, originalPrice: 2299, description: "Breathable cotton shorts with an adjustable waist and clean finish.", images: ["https://images.unsplash.com/photo-1562183241-b937e95585b6?auto=format&fit=crop&w=900&q=85"], sizes: ["S", "M", "L", "XL"], colors: ["Stone", "Navy"], stock: 15, sku: "RL-SH-013", is_new: false, is_best_seller: false, is_featured: false, active: true },
  { id: "p14", slug: "everyday-track-pant", name: "Everyday Track Pant", category: "Track Pants", brand: "RICH LOOK MEN'S COLLECTION", price: 2499, originalPrice: 3199, description: "A tapered track pant in soft, flexible cotton for off-duty comfort.", images: ["https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&w=900&q=85"], sizes: ["S", "M", "L", "XL"], colors: ["Black", "Heather Grey"], stock: 19, sku: "RL-TP-014", is_new: true, is_best_seller: false, is_featured: false, active: true },
  { id: "p15", slug: "classic-cotton-cap", name: "Classic Cotton Cap", category: "Caps", brand: "RICH LOOK MEN'S COLLECTION", price: 999, originalPrice: 1299, description: "An understated cotton twill cap with an adjustable back strap.", images: ["https://images.unsplash.com/photo-1588850561407-ed78c282e89b?auto=format&fit=crop&w=900&q=85"], sizes: ["One size"], colors: ["Black", "Khaki"], stock: 28, sku: "RL-CP-015", is_new: true, is_best_seller: false, is_featured: true, active: true },
  { id: "p16", slug: "no-01-eau-de-parfum", name: "No. 01 Eau de Parfum", category: "Perfumes", brand: "RICH LOOK MEN'S COLLECTION", price: 2499, originalPrice: 2999, description: "A modern, warm fragrance with a balanced, quietly distinctive finish.", images: ["https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=900&q=85"], sizes: ["50 ml"], colors: ["Clear"], stock: 9, sku: "RL-PF-016", is_new: true, is_best_seller: false, is_featured: false, active: true },
  { id: "p17", slug: "slim-leather-wallet", name: "Slim Leather Wallet", category: "Wallets", brand: "RICH LOOK MEN'S COLLECTION", price: 1699, originalPrice: 2199, description: "A compact leather wallet with a clean profile and considered storage.", images: ["https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=900&q=85"], sizes: ["One size"], colors: ["Black", "Brown"], stock: 13, sku: "RL-WL-017", is_new: false, is_best_seller: true, is_featured: false, active: true },
  { id: "p18", slug: "minimal-steel-watch", name: "Minimal Steel Watch", category: "Watches", brand: "RICH LOOK MEN'S COLLECTION", price: 4999, originalPrice: 6499, description: "A clean dial, polished steel case, and a versatile everyday profile.", images: ["https://images.unsplash.com/photo-1524592094714-0f0654e20314?auto=format&fit=crop&w=900&q=85"], sizes: ["One size"], colors: ["Silver"], stock: 7, sku: "RL-WT-018", is_new: false, is_best_seller: true, is_featured: true, active: true }
];

export type ShopCategory = {
  name: string;
  slug: string;
  group: "Clothing" | "Accessories";
  image: string;
};

export const shopCategories: ShopCategory[] = [
  { name: "Shirts", slug: "shirts", group: "Clothing", image: "https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=900&q=85" },
  { name: "T-Shirts", slug: "t-shirts", group: "Clothing", image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=85" },
  { name: "Jeans", slug: "jeans", group: "Clothing", image: "https://images.unsplash.com/photo-1542272604-787c3835535d?auto=format&fit=crop&w=900&q=85" },
  { name: "Formal Wear", slug: "formal-wear", group: "Clothing", image: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=900&q=85" },
  { name: "Casual Wear", slug: "casual-wear", group: "Clothing", image: "https://images.unsplash.com/photo-1603252109303-2751441dd157?auto=format&fit=crop&w=900&q=85" },
  { name: "Oversized T-Shirts", slug: "oversized-t-shirts", group: "Clothing", image: "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?auto=format&fit=crop&w=900&q=85" },
  { name: "Hoodies", slug: "hoodies", group: "Clothing", image: "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=900&q=85" },
  { name: "Jackets", slug: "jackets", group: "Clothing", image: "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=85" },
  { name: "Trousers", slug: "trousers", group: "Clothing", image: "https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&w=900&q=85" },
  { name: "Shorts", slug: "shorts", group: "Clothing", image: "https://images.unsplash.com/photo-1562183241-b937e95585b6?auto=format&fit=crop&w=900&q=85" },
  { name: "Track Pants", slug: "track-pants", group: "Clothing", image: "https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&w=900&q=85" },
  { name: "Caps", slug: "caps", group: "Accessories", image: "https://images.unsplash.com/photo-1588850561407-ed78c282e89b?auto=format&fit=crop&w=900&q=85" },
  { name: "Goggles / Sunglasses", slug: "goggles-sunglasses", group: "Accessories", image: "https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=900&q=85" },
  { name: "Perfumes", slug: "perfumes", group: "Accessories", image: "https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=900&q=85" },
  { name: "Belts", slug: "belts", group: "Accessories", image: "https://images.unsplash.com/photo-1664286074176-5206ee5dc878?auto=format&fit=crop&w=900&q=85" },
  { name: "Wallets", slug: "wallets", group: "Accessories", image: "https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=900&q=85" },
  { name: "Watches", slug: "watches", group: "Accessories", image: "https://images.unsplash.com/photo-1524592094714-0f0654e20314?auto=format&fit=crop&w=900&q=85" }
];

export const categories = ["New Arrivals", "Men's Clothing", "New Shirts", "Shirts", "T-Shirts", "Jeans", "Trousers", "Casual Wear", "Formal Wear", "Oversized T-Shirts", "Hoodies", "Jackets", "Track Pants", "Shorts", "Accessories", "Other Fashion Accessories", "Caps", "Sunglasses", "Goggles / Sunglasses", "Perfumes", "Belts", "Wallets", "Watches"];

export function getProductCategory(product: Product): string {
  if (product.category.toLowerCase() !== "accessories") return product.category;
  const identity = `${product.slug} ${product.name}`.toLowerCase();
  if (identity.includes("belt")) return "Belts";
  if (identity.includes("sunglass") || identity.includes("goggle")) return "Goggles / Sunglasses";
  if (identity.includes("cap") || identity.includes("hat")) return "Caps";
  if (identity.includes("perfume") || identity.includes("fragrance")) return "Perfumes";
  if (identity.includes("wallet")) return "Wallets";
  if (identity.includes("watch")) return "Watches";
  return product.category;
}

export const formatPrice = (price: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(price);
