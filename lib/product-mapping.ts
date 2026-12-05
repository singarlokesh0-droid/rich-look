import { getProductCategory, type Product } from "@/lib/products";

type DatabaseProduct = Omit<Product, "originalPrice" | "createdAt"> & {
  original_price: number;
  created_at?: string;
};

export function mapDatabaseProduct(row: DatabaseProduct): Product {
  const { original_price, created_at, ...product } = row;
  const mapped = {
    ...product,
    brand: product.brand === "RICH LOOK" ? "RICH LOOK MEN'S COLLECTION" : product.brand,
    originalPrice: Number(original_price),
    createdAt: created_at
  };
  return { ...mapped, category: getProductCategory(mapped) };
}
