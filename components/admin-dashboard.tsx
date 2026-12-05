"use client";

import Link from "next/link";
import Image from "next/image";
import { Camera, ImagePlus, X } from "lucide-react";
import { ChangeEvent, FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { categories as seedCategories, formatPrice, shopCategories, type Product } from "@/lib/products";
import { mapDatabaseProduct } from "@/lib/product-mapping";
import { optimizeProductImage } from "@/lib/image-optimization";
import { defaultStoreSettings, type StoreSettings } from "@/lib/store-settings";
import { announcementTypeOptions, type AnnouncementRecord, type AnnouncementType } from "@/lib/announcements";
import { AdminMfaGate } from "@/components/admin-mfa-gate";

type Order = { id: string; user_id: string; customer_name: string; customer_email: string; phone: string; address: Record<string, string>; total: number; payment_method: string; payment_status: string; status: string; created_at: string; order_items: { product_name: string; quantity: number; unit_price: number; size: string; color: string }[] };
type AnnouncementForm = { message: string; announcement_type: AnnouncementType; priority: string; starts_at: string; ends_at: string };
const emptyAnnouncementForm: AnnouncementForm = { message: "", announcement_type: "store_update", priority: "0", starts_at: "", ends_at: "" };
type Category = { id?: string; name: string; slug: string; image_url?: string };
type Coupon = { id: string; code: string; discount_type: "percentage" | "fixed"; discount_value: number; active: boolean; used_count: number; usage_limit: number | null };
type DashboardAnalytics = { total_sales: number; total_orders: number; low_stock_products: number; total_products: number; total_customers: number; out_of_stock_products: number };
type BestSeller = { product_name: string; units_sold: number };
type ContactMessage = { id: string; name: string; email: string; message: string; created_at: string };
type SalesPoint = { period_start: string; total_sales: number; order_count: number };
type CustomerSummary = { user_id: string; full_name: string; email: string; phone: string; created_at: string; order_count: number; total_spend: number; last_order_at: string | null };
type InventoryAdjustment = { id: number; product_id: string | null; product_name: string; quantity_before: number; quantity_after: number; quantity_change: number; reason: string; changed_by: string | null; created_at: string };
type ProductImageDraft = { id: string; file: File; preview: string };
type ProductQuickEdit = { price: string; stock: string };
type SalesPeriod = "daily" | "weekly" | "monthly";
const emptyProduct = { name: "", slug: "", category: "Shirts", brand: "RICH LOOK MEN'S COLLECTION", price: "", originalPrice: "", description: "", sizes: "S, M, L, XL, XXL", colors: "Black, White", stock: "10", sku: "", is_new: false, is_best_seller: false, is_featured: false, active: true, images: "" };
const allowedSizes = ["S", "M", "L", "XL", "XXL", "One size"];

function splitList(value: string) {
  return value.split(",").map(item => item.trim()).filter(Boolean);
}

function getErrorMessage(reason: unknown, fallback: string) {
  if (reason instanceof Error) return reason.message;
  if (typeof reason === "object" && reason !== null && "message" in reason && typeof reason.message === "string") {
    return reason.message;
  }
  return fallback;
}

function toDateTimeLocal(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [requiresMfa, setRequiresMfa] = useState(false);
  const [tab, setTab] = useState("Overview");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [hasMoreOrders, setHasMoreOrders] = useState(false);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [hasMoreCustomers, setHasMoreCustomers] = useState(false);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerSummary | null>(null);
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [loadingCustomerOrders, setLoadingCustomerOrders] = useState(false);
  const [customerSearch, setCustomerSearch] = useState("");
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [categoryList, setCategoryList] = useState<Category[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [analytics, setAnalytics] = useState<DashboardAnalytics>({ total_sales: 0, total_orders: 0, low_stock_products: 0, total_products: 0, total_customers: 0, out_of_stock_products: 0 });
  const [bestSellers, setBestSellers] = useState<BestSeller[]>([]);
  const [salesPeriod, setSalesPeriod] = useState<SalesPeriod>("daily");
  const [salesData, setSalesData] = useState<Record<SalesPeriod, SalesPoint[]>>({ daily: [], weekly: [], monthly: [] });
  const [inventoryAdjustments, setInventoryAdjustments] = useState<InventoryAdjustment[]>([]);
  const [inventoryFilter, setInventoryFilter] = useState<"all" | "low" | "out">("all");
  const [inventoryDrafts, setInventoryDrafts] = useState<Record<string, { stock: string; reason: string }>>({});
  const [productSearch, setProductSearch] = useState("");
  const [productCategoryFilter, setProductCategoryFilter] = useState("");
  const [productStatusFilter, setProductStatusFilter] = useState("all");
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [storeSettings, setStoreSettings] = useState(defaultStoreSettings);
  const [storeLogoFile, setStoreLogoFile] = useState<File | null>(null);
  const [storeLogoPreview, setStoreLogoPreview] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [contactMessages, setContactMessages] = useState<ContactMessage[]>([]);
  const [productForm, setProductForm] = useState(emptyProduct);
  const [editing, setEditing] = useState<string | null>(null);
  const [pendingImages, setPendingImages] = useState<ProductImageDraft[]>([]);
  const pendingImagesRef = useRef<ProductImageDraft[]>([]);
  const [processingImages, setProcessingImages] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [quickEdits, setQuickEdits] = useState<Record<string, ProductQuickEdit>>({});
  const [newCategory, setNewCategory] = useState("");
  const [categoryImage, setCategoryImage] = useState<File | null>(null);
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [announcementForm, setAnnouncementForm] = useState<AnnouncementForm>(emptyAnnouncementForm);
  const [editingAnnouncement, setEditingAnnouncement] = useState<string | null>(null);
  const [previewAnnouncement, setPreviewAnnouncement] = useState(false);
  const [savingAnnouncement, setSavingAnnouncement] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [couponDiscount, setCouponDiscount] = useState("");
  const [couponType, setCouponType] = useState<"percentage" | "fixed">("percentage");
  const supabase = getSupabase();

  const refresh = useCallback(async () => {
    if (!supabase) return;
    const [productResult, orderResult, announcementResult, categoryResult, couponsResult, analyticsResult, bestSellersResult, messagesResult, customersResult, settingsResult, inventoryResult, dailyResult, weeklyResult, monthlyResult] = await Promise.all([
      supabase.from("products").select("*").order("created_at", { ascending: false }),
      supabase.from("orders").select("id,user_id,customer_name,customer_email,phone,address,total,payment_method,payment_status,status,created_at,order_items(product_name,quantity,unit_price,size,color)").order("created_at", { ascending: false }).limit(50),
      supabase.from("announcements").select("*").order("priority", { ascending: false }).order("created_at", { ascending: false }),
      supabase.from("categories").select("*").order("name"),
      supabase.from("coupons").select("*").order("created_at", { ascending: false }),
      supabase.rpc("get_admin_analytics"),
      supabase.rpc("get_admin_best_sellers", { p_limit: 5 }),
      supabase.from("contact_messages").select("*").order("created_at", { ascending: false }).limit(100),
      supabase.rpc("get_admin_customers", { p_limit: 100, p_offset: 0 }),
      supabase.from("store_settings").select("*").eq("id", true).single(),
      supabase.from("inventory_adjustments").select("*").order("created_at", { ascending: false }).limit(100),
      supabase.rpc("get_admin_sales_analytics", { p_period: "daily" }),
      supabase.rpc("get_admin_sales_analytics", { p_period: "weekly" }),
      supabase.rpc("get_admin_sales_analytics", { p_period: "monthly" })
    ]);
    const failures = [
      { resource: "products", error: productResult.error },
      { resource: "orders", error: orderResult.error },
      { resource: "announcements", error: announcementResult.error },
      { resource: "categories", error: categoryResult.error },
      { resource: "coupons", error: couponsResult.error },
      { resource: "admin analytics", error: analyticsResult.error },
      { resource: "best sellers", error: bestSellersResult.error },
      { resource: "contact messages", error: messagesResult.error },
      { resource: "customers", error: customersResult.error },
      { resource: "store settings", error: settingsResult.error },
      { resource: "inventory history", error: inventoryResult.error },
      { resource: "daily sales analytics", error: dailyResult.error },
      { resource: "weekly sales analytics", error: weeklyResult.error },
      { resource: "monthly sales analytics", error: monthlyResult.error }
    ];
    const failed = failures.find(item => item.error);
    if (failed?.error) throw new Error(`Could not load ${failed.resource}: ${failed.error.message}`);
    const analyticsRow = analyticsResult.data?.[0];
    if (!analyticsRow) throw new Error("The admin analytics query returned no data.");
    setProducts((productResult.data ?? []).map(row => mapDatabaseProduct(row as Parameters<typeof mapDatabaseProduct>[0])));
    setOrders((orderResult.data ?? []) as Order[]);
    setHasMoreOrders((orderResult.data ?? []).length === 50);
    setAnnouncements((announcementResult.data ?? []) as AnnouncementRecord[]);
    setCategoryList((categoryResult.data ?? []) as Category[]);
    setCoupons((couponsResult.data ?? []) as Coupon[]);
    setAnalytics(analyticsRow as DashboardAnalytics);
    setBestSellers((bestSellersResult.data ?? []) as BestSeller[]);
    setContactMessages((messagesResult.data ?? []) as ContactMessage[]);
    setCustomers((customersResult.data ?? []) as CustomerSummary[]);
    setHasMoreCustomers((customersResult.data ?? []).length === 100);
    setStoreSettings(settingsResult.data as StoreSettings);
    setInventoryAdjustments((inventoryResult.data ?? []) as InventoryAdjustment[]);
    setSalesData({
      daily: (dailyResult.data ?? []) as SalesPoint[],
      weekly: (weeklyResult.data ?? []) as SalesPoint[],
      monthly: (monthlyResult.data ?? []) as SalesPoint[]
    });
  }, [supabase]);

  const completeMfa = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError("");
    try {
      const { data, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assuranceError) throw assuranceError;
      if (data.currentLevel !== "aal2") throw new Error("Administrator MFA verification is required.");
      await refresh();
      setAuthorized(true);
      setRequiresMfa(false);
    } catch (reason) {
      setError(getErrorMessage(reason, "Could not verify administrator access."));
      setRequiresMfa(false);
    } finally {
      setLoading(false);
    }
  }, [refresh, supabase]);

  useEffect(() => () => {
    pendingImagesRef.current.forEach(image => URL.revokeObjectURL(image.preview));
  }, []);

  useEffect(() => {
    if (!storeLogoFile) {
      setStoreLogoPreview("");
      return;
    }
    const preview = URL.createObjectURL(storeLogoFile);
    setStoreLogoPreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [storeLogoFile]);

  function clearPendingImages() {
    pendingImagesRef.current.forEach(image => URL.revokeObjectURL(image.preview));
    pendingImagesRef.current = [];
    setPendingImages([]);
  }

  function removePendingImage(id: string) {
    const removed = pendingImagesRef.current.find(image => image.id === id);
    if (removed) URL.revokeObjectURL(removed.preview);
    const next = pendingImagesRef.current.filter(image => image.id !== id);
    pendingImagesRef.current = next;
    setPendingImages(next);
  }

  async function addProductImages(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!files.length) return;
    const currentCount = splitList(productForm.images).length + pendingImagesRef.current.length;
    if (currentCount + files.length > 8) {
      setError("A product can have up to 8 images.");
      return;
    }

    setError("");
    setProcessingImages(true);
    const prepared: ProductImageDraft[] = [];
    try {
      for (const file of files) {
        const optimized = await optimizeProductImage(file);
        prepared.push({ id: crypto.randomUUID(), file: optimized, preview: URL.createObjectURL(optimized) });
      }
      const next = [...pendingImagesRef.current, ...prepared];
      pendingImagesRef.current = next;
      setPendingImages(next);
    } catch (reason) {
      prepared.forEach(image => URL.revokeObjectURL(image.preview));
      setError(reason instanceof Error ? reason.message : "Could not prepare the selected images.");
    } finally {
      setProcessingImages(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function check() {
      if (!supabase) { setError("Configure Supabase in .env.local, then apply database/schema.sql before using the dashboard."); setLoading(false); return; }
      try {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!session) { setError("Sign in with an administrator account to continue."); setLoading(false); return; }
        const user = session.user;
        const { data: profile, error: profileError } = await supabase.from("profiles").select("role").eq("id", user.id).single();
        if (profileError) throw profileError;
        if (profile?.role !== "admin") { setError("This account does not have administrator access."); setLoading(false); return; }
        const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (assuranceError) throw assuranceError;
        if (assurance.currentLevel !== "aal2") {
          if (active) { setRequiresMfa(true); setLoading(false); }
          return;
        }
        await refresh();
        if (active) { setAuthorized(true); setLoading(false); }
      } catch (reason) {
        if (active) { setError(getErrorMessage(reason, "Could not verify administrator access.")); setLoading(false); }
      }
    }
    void check();
    return () => { active = false; };
  }, [refresh, supabase]);

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    if (!supabase) {
      setError("Supabase is not configured. Product changes cannot be saved.");
      return;
    }
    if (savingProduct || processingImages) return;

    const price = Number(productForm.price);
    const originalPrice = Number(productForm.originalPrice);
    const stock = Number(productForm.stock);
    const sizes = splitList(productForm.sizes);
    const colors = splitList(productForm.colors);
    const images = splitList(productForm.images);
    if (!productForm.name.trim() || !productForm.sku.trim() || !productForm.brand.trim() || !productForm.description.trim() || !productForm.category) {
      setError("Product name, SKU, brand, category and description are required.");
      return;
    }
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(originalPrice) || originalPrice <= 0 || originalPrice < price) {
      setError("Enter valid selling and original prices. The original price must be at least the selling price.");
      return;
    }
    if (!Number.isInteger(stock) || stock < 0) {
      setError("Stock must be a whole number of 0 or more.");
      return;
    }
    if (!sizes.length || !colors.length) {
      setError("Choose at least one available size and colour.");
      return;
    }
    if (!images.length && !pendingImages.length) {
      setError("Add at least one product image URL or upload an image.");
      return;
    }
    if (images.length + pendingImages.length > 8) {
      setError("A product can have up to 8 images.");
      return;
    }

    setSavingProduct(true);
    const uploadedPaths: string[] = [];
    try {
      for (const image of pendingImagesRef.current) {
        const path = `products/${crypto.randomUUID()}.${image.file.type.split("/")[1]}`;
        const { error: uploadError } = await supabase.storage.from("product-images").upload(path, image.file, { upsert: false, contentType: image.file.type });
        if (uploadError) throw uploadError;
        uploadedPaths.push(path);
        const { data } = supabase.storage.from("product-images").getPublicUrl(path);
        images.push(data.publicUrl);
      }
      const payload = {
        name: productForm.name.trim(), slug: productForm.slug.trim() || productForm.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
        category: productForm.category, brand: productForm.brand.trim(), price, original_price: originalPrice,
        description: productForm.description.trim(), images, sizes, colors, stock, sku: productForm.sku.trim(),
        is_new: productForm.is_new, is_best_seller: productForm.is_best_seller, is_featured: productForm.is_featured, active: productForm.active
      };
      const result = editing
        ? await supabase.from("products").update(payload).eq("id", editing)
        : await supabase.from("products").insert(payload);
      if (result.error) throw result.error;
    } catch (reason) {
      let cleanupFailure = "";
      if (uploadedPaths.length) {
        try {
          const { error: cleanupError } = await supabase.storage.from("product-images").remove(uploadedPaths);
          if (cleanupError) cleanupFailure = ` Uploaded images could not be cleaned up: ${cleanupError.message}`;
        } catch (cleanupReason) {
          cleanupFailure = ` Uploaded images could not be cleaned up: ${cleanupReason instanceof Error ? cleanupReason.message : "Unknown storage error."}`;
        }
      }
      setError(`${reason instanceof Error ? reason.message : "Could not save product."}${cleanupFailure}`);
      setSavingProduct(false);
      return;
    }

    const successMessage = editing ? "Product updated." : "Product created and published to the store.";
    setProductForm(emptyProduct);
    setEditing(null);
    clearPendingImages();
    setSavingProduct(false);
    try {
      await refresh();
      setMessage(successMessage);
    } catch (reason) {
      setError(`Product saved, but the dashboard could not refresh: ${reason instanceof Error ? reason.message : "Unknown error."}`);
    }
  }

  function editProduct(product: Product) {
    clearPendingImages();
    setProductForm({
      name: product.name, slug: product.slug, category: product.category, brand: product.brand,
      price: String(product.price), originalPrice: String(product.originalPrice),
      description: product.description, sizes: product.sizes.join(", "), colors: product.colors.join(", "),
      stock: String(product.stock), sku: product.sku, is_new: product.is_new, is_best_seller: product.is_best_seller,
      is_featured: product.is_featured, active: product.active, images: product.images.join(", ")
    });
    setEditing(product.id); setTab("Products");
  }

  function cancelProductEdit() {
    clearPendingImages();
    setEditing(null);
    setProductForm(emptyProduct);
  }

  function updateQuickEdit(product: Product, field: keyof ProductQuickEdit, value: string) {
    setQuickEdits(current => {
      const currentProduct = current[product.id] ?? { price: String(product.price), stock: String(product.stock) };
      return { ...current, [product.id]: { ...currentProduct, [field]: value } };
    });
  }

  async function saveQuickEdit(product: Product, field: keyof ProductQuickEdit) {
    setError("");
    setMessage("");
    if (!supabase) {
      setError("Supabase is not configured. Product changes cannot be saved.");
      return;
    }
    const value = Number(quickEdits[product.id]?.[field] ?? product[field]);
    if (field === "price" && (!Number.isFinite(value) || value <= 0 || value > product.originalPrice)) {
      setError("Enter a positive price no higher than the product's original price.");
      return;
    }
    if (field === "stock" && (!Number.isInteger(value) || value < 0)) {
      setError("Stock must be a whole number of 0 or more.");
      return;
    }
    const changes = field === "price" ? { price: value } : { stock: value };
    try {
      const { error: updateError } = await supabase.from("products").update(changes).eq("id", product.id);
      if (updateError) throw updateError;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update the product.");
      return;
    }
    setQuickEdits(current => {
      const next = { ...current };
      delete next[product.id];
      return next;
    });
    try {
      await refresh();
      setMessage(field === "price" ? "Product price updated." : "Product stock updated.");
    } catch (reason) {
      setError(`Product was updated, but the dashboard could not refresh: ${reason instanceof Error ? reason.message : "Unknown error."}`);
    }
  }

  async function toggleProductActive(product: Product) {
    setError("");
    setMessage("");
    if (!supabase) {
      setError("Supabase is not configured. Product changes cannot be saved.");
      return;
    }
    try {
      const { error: updateError } = await supabase.from("products").update({ active: !product.active }).eq("id", product.id);
      if (updateError) throw updateError;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update product visibility.");
      return;
    }
    try {
      await refresh();
      setMessage(product.active ? "Product deactivated." : "Product activated and visible in its category.");
    } catch (reason) {
      setError(`Product status was updated, but the dashboard could not refresh: ${reason instanceof Error ? reason.message : "Unknown error."}`);
    }
  }

  async function deleteProduct(product: Product) {
    if (!supabase) {
      setError("Supabase is not configured. Product changes cannot be saved.");
      return;
    }
    if (!window.confirm("Delete this product? This cannot be undone.")) return;
    setError("");
    setMessage("");
    try {
      const { error: deleteError } = await supabase.from("products").delete().eq("id", product.id);
      if (deleteError) throw deleteError;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete the product.");
      return;
    }
    let imageCleanupFailed = false;
    const storagePrefix = "/storage/v1/object/public/product-images/";
    const storageOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL
      ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin
      : "";
    const imagePaths = product.images.flatMap(image => {
      try {
        const url = new URL(image);
        if (url.origin !== storageOrigin) return [];
        const index = url.pathname.indexOf(storagePrefix);
        return index < 0 ? [] : [decodeURIComponent(url.pathname.slice(index + storagePrefix.length))];
      } catch {
        return [];
      }
    });
    if (imagePaths.length) {
      try {
        const { error: cleanupError } = await supabase.storage.from("product-images").remove(imagePaths);
        if (cleanupError) throw cleanupError;
      } catch (reason) {
        imageCleanupFailed = true;
        setError(`Product deleted, but its stored images could not be removed: ${reason instanceof Error ? reason.message : "Unknown storage error."}`);
      }
    }
    try {
      await refresh();
      if (!imageCleanupFailed) setMessage("Product deleted.");
    } catch (reason) {
      setError(`Product deleted, but the dashboard could not refresh: ${reason instanceof Error ? reason.message : "Unknown error."}`);
    }
  }

  async function saveAnnouncement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!supabase) return;
    const message = announcementForm.message.trim();
    const priority = Number(announcementForm.priority);
    if (!message) {
      setError("Enter an announcement message.");
      return;
    }
    if (!Number.isInteger(priority) || priority < 0 || priority > 100) {
      setError("Priority must be a whole number from 0 to 100.");
      return;
    }
    const startsAt = announcementForm.starts_at ? new Date(announcementForm.starts_at) : null;
    const endsAt = announcementForm.ends_at ? new Date(announcementForm.ends_at) : null;
    if ((startsAt && Number.isNaN(startsAt.getTime())) || (endsAt && Number.isNaN(endsAt.getTime()))) {
      setError("Enter valid announcement dates.");
      return;
    }
    if (startsAt && endsAt && endsAt <= startsAt) {
      setError("The end date must be later than the start date.");
      return;
    }
    setSavingAnnouncement(true);
    const wasEditing = Boolean(editingAnnouncement);
    try {
      const payload = {
        message,
        announcement_type: announcementForm.announcement_type,
        priority,
        starts_at: startsAt?.toISOString() ?? null,
        ends_at: endsAt?.toISOString() ?? null
      };
      const result = editingAnnouncement
        ? await supabase.from("announcements").update(payload).eq("id", editingAnnouncement)
        : await supabase.from("announcements").insert({ ...payload, active: true });
      if (result.error) throw result.error;
      setAnnouncementForm(emptyAnnouncementForm);
      setEditingAnnouncement(null);
      setPreviewAnnouncement(false);
      try {
        await refresh();
        setMessage(wasEditing ? "Announcement updated." : "Announcement published.");
      } catch (reason) {
        setError(`Announcement saved, but the list could not refresh: ${reason instanceof Error ? reason.message : "Unknown error."}`);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save the announcement.");
    } finally {
      setSavingAnnouncement(false);
    }
  }
  async function toggleAnnouncement(item: AnnouncementRecord) {
    if (!supabase) return;
    setError(""); setMessage("");
    try {
      const { error: updateError } = await supabase.from("announcements").update({ active: !item.active }).eq("id", item.id);
      if (updateError) throw updateError;
      await refresh();
      setMessage(item.active ? "Announcement deactivated." : "Announcement activated.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update the announcement.");
    }
  }
  function editAnnouncement(item: AnnouncementRecord) {
    setAnnouncementForm({
      message: item.message,
      announcement_type: item.announcement_type,
      priority: String(item.priority),
      starts_at: toDateTimeLocal(item.starts_at),
      ends_at: toDateTimeLocal(item.ends_at)
    });
    setEditingAnnouncement(item.id);
    setPreviewAnnouncement(false);
    setTab("Announcements");
  }
  async function deleteAnnouncement(id: string) {
    if (!supabase || !window.confirm("Delete this announcement?")) return;
    setError(""); setMessage("");
    try {
      const { error: deleteError } = await supabase.from("announcements").delete().eq("id", id);
      if (deleteError) throw deleteError;
      if (editingAnnouncement === id) {
        setEditingAnnouncement(null);
        setAnnouncementForm(emptyAnnouncementForm);
      }
      await refresh();
      setMessage("Announcement deleted.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete the announcement.");
    }
  }
  async function createCoupon(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setMessage("");
    if (!supabase) return;
    const form = new FormData(event.currentTarget);
    const discount_value = Number(couponDiscount);
    if (!Number.isFinite(discount_value) || discount_value <= 0 || (couponType === "percentage" && discount_value > 100)) {
      setError("Enter a positive discount (up to 100% for percentage coupons).");
      return;
    }
    const { error: saveError } = await supabase.from("coupons").insert({
      code: couponCode.trim().toUpperCase(), discount_type: couponType, discount_value,
      usage_limit: form.get("usage_limit") ? Number(form.get("usage_limit")) : null,
      starts_at: form.get("starts") ? new Date(String(form.get("starts"))).toISOString() : new Date().toISOString(),
      ends_at: form.get("ends") ? new Date(String(form.get("ends"))).toISOString() : null
    });
    if (saveError) setError(saveError.message);
    else { setCouponCode(""); setCouponDiscount(""); await refresh(); setMessage("Coupon created."); }
  }
  async function toggleCoupon(coupon: Coupon) {
    if (!supabase) return;
    const { error: updateError } = await supabase.from("coupons").update({ active: !coupon.active }).eq("id", coupon.id);
    if (updateError) setError(updateError.message); else await refresh();
  }
  async function deleteCoupon(id: string) {
    if (!supabase || !window.confirm("Delete this coupon?")) return;
    const { error: deleteError } = await supabase.from("coupons").delete().eq("id", id);
    if (deleteError) setError(deleteError.message); else await refresh();
  }
  async function createCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!supabase) return;
    try {
      let image_url = categoryList.find(item => item.id === editingCategory)?.image_url;
      if (categoryImage) {
        const optimized = await optimizeProductImage(categoryImage);
        const path = `categories/${crypto.randomUUID()}`;
        const { error: uploadError } = await supabase.storage.from("product-images").upload(path, optimized, { contentType: optimized.type });
        if (uploadError) throw uploadError;
        image_url = supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl;
      }
      const payload = { name: newCategory.trim(), slug: newCategory.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), image_url };
      const result = editingCategory
        ? await supabase.from("categories").update(payload).eq("id", editingCategory)
        : await supabase.from("categories").insert(payload);
      if (result.error) throw result.error;
      setNewCategory(""); setCategoryImage(null); setEditingCategory(null); await refresh(); setMessage(editingCategory ? "Category updated." : "Category added.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save category."); }
  }
  async function removeCategory(id: string | undefined) {
    if (!supabase || !id || !window.confirm("Delete this category? Products in it will not be deleted.")) return;
    const { error: deleteError } = await supabase.from("categories").delete().eq("id", id);
    if (deleteError) setError(deleteError.message); else await refresh();
  }
  async function changeOrderStatus(order: Order, status: string) {
    if (!supabase) {
      setError("Supabase is not configured. Order status cannot be updated.");
      return;
    }
    setError("");
    setMessage("");
    try {
      const { error: updateError } = await supabase.from("orders").update({ status }).eq("id", order.id);
      if (updateError) throw updateError;
      await refresh();
      setMessage("Order status updated.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update order status.");
    }
  }
  async function loadMoreOrders() {
    if (!supabase || loadingOrders) return;
    setLoadingOrders(true);
    try {
      const { data, error: resultError } = await supabase.from("orders")
        .select("id,user_id,customer_name,customer_email,phone,address,total,payment_method,payment_status,status,created_at,order_items(product_name,quantity,unit_price,size,color)")
        .order("created_at", { ascending: false }).range(orders.length, orders.length + 49);
      if (resultError) throw resultError;
      setOrders(current => [...current, ...((data ?? []) as Order[])]);
      setHasMoreOrders((data ?? []).length === 50);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load older orders.");
    } finally {
      setLoadingOrders(false);
    }
  }

  async function loadMoreCustomers() {
    if (!supabase || !hasMoreCustomers || loadingCustomers) return;
    setLoadingCustomers(true);
    try {
      const { data, error: resultError } = await supabase.rpc("get_admin_customers", { p_limit: 100, p_offset: customers.length });
      if (resultError) throw resultError;
      const nextCustomers = (data ?? []) as CustomerSummary[];
      setCustomers(current => [...current, ...nextCustomers]);
      setHasMoreCustomers(nextCustomers.length === 100);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load more customers.");
    } finally {
      setLoadingCustomers(false);
    }
  }

  async function viewCustomerHistory(customer: CustomerSummary) {
    if (!supabase) {
      setError("Supabase is not configured. Customer history cannot be loaded.");
      return;
    }
    setSelectedCustomer(customer);
    setCustomerOrders([]);
    setLoadingCustomerOrders(true);
    setError("");
    try {
      const { data, error: historyError } = await supabase.from("orders")
        .select("id,user_id,customer_name,customer_email,phone,address,total,payment_method,payment_status,status,created_at,order_items(product_name,quantity,unit_price,size,color)")
        .eq("user_id", customer.user_id)
        .order("created_at", { ascending: false });
      if (historyError) throw historyError;
      setCustomerOrders((data ?? []) as Order[]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load customer orders.");
    } finally {
      setLoadingCustomerOrders(false);
    }
  }

  function updateInventoryDraft(product: Product, field: "stock" | "reason", value: string) {
    setInventoryDrafts(current => {
      const currentDraft = current[product.id] ?? { stock: String(product.stock), reason: "" };
      return { ...current, [product.id]: { ...currentDraft, [field]: value } };
    });
  }

  async function saveInventoryAdjustment(product: Product) {
    if (!supabase) {
      setError("Supabase is not configured. Inventory changes cannot be saved.");
      return;
    }
    const draft = inventoryDrafts[product.id] ?? { stock: String(product.stock), reason: "" };
    const stock = Number(draft.stock);
    if (!Number.isInteger(stock) || stock < 0) {
      setError("Stock must be a whole number of 0 or more.");
      return;
    }
    if (!draft.reason.trim()) {
      setError("Add a reason for this stock adjustment.");
      return;
    }
    setError("");
    setMessage("");
    const { error: adjustmentError } = await supabase.rpc("admin_adjust_stock", {
      p_product_id: product.id,
      p_stock: stock,
      p_reason: draft.reason.trim()
    });
    if (adjustmentError) {
      setError(adjustmentError.message);
      return;
    }
    setInventoryDrafts(current => {
      const next = { ...current };
      delete next[product.id];
      return next;
    });
    try {
      await refresh();
      setMessage(`Stock adjusted for ${product.name}.`);
    } catch (reason) {
      setError(`Stock was updated, but the dashboard could not refresh: ${reason instanceof Error ? reason.message : "Unknown error."}`);
    }
  }

  async function saveStoreSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setError("Supabase is not configured. Store settings cannot be saved.");
      return;
    }
    if (!storeSettings.store_name.trim()) {
      setError("Store name is required.");
      return;
    }
    setSavingSettings(true);
    setError("");
    setMessage("");
    let uploadedPath = "";
    try {
      let storeLogoUrl = storeSettings.store_logo_url;
      if (storeLogoFile) {
        const optimized = await optimizeProductImage(storeLogoFile);
        uploadedPath = `store/logos/${crypto.randomUUID()}.${optimized.type.split("/")[1]}`;
        const { error: uploadError } = await supabase.storage.from("product-images").upload(uploadedPath, optimized, {
          upsert: false,
          contentType: optimized.type
        });
        if (uploadError) throw uploadError;
        storeLogoUrl = supabase.storage.from("product-images").getPublicUrl(uploadedPath).data.publicUrl;
      }
      const { data, error: updateError } = await supabase.from("store_settings").update({
        store_name: storeSettings.store_name.trim(),
        contact_email: storeSettings.contact_email.trim(),
        contact_phone: storeSettings.contact_phone.trim(),
        contact_address: storeSettings.contact_address.trim(),
        store_logo_url: storeLogoUrl,
        currency: "INR",
        announcement_bar_enabled: storeSettings.announcement_bar_enabled
      }).eq("id", true).select("*").single();
      if (updateError) throw updateError;
      setStoreSettings(data as StoreSettings);
      setStoreLogoFile(null);
      setMessage("Store settings saved.");
    } catch (reason) {
      let cleanupFailure = "";
      if (uploadedPath) {
        try {
          const { error: cleanupError } = await supabase.storage.from("product-images").remove([uploadedPath]);
          if (cleanupError) cleanupFailure = ` The uploaded logo could not be cleaned up: ${cleanupError.message}`;
        } catch (cleanupReason) {
          cleanupFailure = ` The uploaded logo could not be cleaned up: ${cleanupReason instanceof Error ? cleanupReason.message : "Unknown storage error."}`;
        }
      }
      setError(`${reason instanceof Error ? reason.message : "Could not save store settings."}${cleanupFailure}`);
    } finally {
      setSavingSettings(false);
    }
  }

  async function signOut() {
    if (!supabase) return;
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) setError(signOutError.message); else window.location.href = "/login";
  }

  if (loading) return <main className="page-shell wrap"><p>Checking administrator access…</p></main>;
  if (requiresMfa && supabase) return <AdminMfaGate client={supabase} onVerified={completeMfa} />;
  if (!authorized) return <main className="page-shell wrap"><div className="form-card"><div className="eyebrow">Store owner</div><h1>Admin dashboard</h1>{error && <div className="notice error">{error}</div>}<p><Link className="button" href="/login?next=%2Fadmin">Sign in</Link></p><Link href="/">Return to store</Link></div></main>;

  const sections = ["Overview", "Products", "Inventory", "Customers", "Analytics", "Categories", "Announcements", "Coupons", "Orders", "Messages", "Settings"];
  const lowStock = products.filter(product => product.active && product.stock > 0 && product.stock < 8);
  const outOfStock = products.filter(product => product.active && product.stock === 0);
  const filteredProducts = products.filter(product => {
    const query = productSearch.trim().toLowerCase();
    const matchesSearch = !query || `${product.name} ${product.sku} ${product.category} ${product.brand}`.toLowerCase().includes(query);
    const matchesCategory = !productCategoryFilter || product.category === productCategoryFilter;
    const matchesStatus = productStatusFilter === "all"
      || (productStatusFilter === "active" && product.active)
      || (productStatusFilter === "hidden" && !product.active)
      || (productStatusFilter === "low" && product.active && product.stock > 0 && product.stock < 8)
      || (productStatusFilter === "out" && product.active && product.stock === 0);
    return matchesSearch && matchesCategory && matchesStatus;
  });
  const filteredOrders = orderStatusFilter === "all" ? orders : orders.filter(order => order.status === orderStatusFilter);
  const filteredCustomers = customers.filter(customer => `${customer.full_name} ${customer.email} ${customer.phone}`.toLowerCase().includes(customerSearch.trim().toLowerCase()));
  const filteredInventory = products.filter(product => inventoryFilter === "all"
    || (inventoryFilter === "low" && product.active && product.stock > 0 && product.stock < 8)
    || (inventoryFilter === "out" && product.active && product.stock === 0));
  const availableUnits = products.reduce((total, product) => total + product.stock, 0);
  const chartData = salesData[salesPeriod];
  const chartMax = Math.max(1, ...chartData.map(point => Number(point.total_sales)));
  const dailySales = salesData.daily[salesData.daily.length - 1]?.total_sales ?? 0;
  const weeklySales = salesData.weekly[salesData.weekly.length - 1]?.total_sales ?? 0;
  const monthlySales = salesData.monthly[salesData.monthly.length - 1]?.total_sales ?? 0;
  const existingImageUrls = splitList(productForm.images);
  const selectedSizes = splitList(productForm.sizes);
  const sizeOptions = Array.from(new Set([...allowedSizes, ...selectedSizes]));
  const productCategories = Array.from(new Set([
    ...shopCategories.map(item => item.name),
    ...seedCategories.filter(item => !["New Arrivals", "Men's Clothing", "New Shirts"].includes(item)),
    ...categoryList.map(item => item.name),
    productForm.category
  ]));
  const sellingPriceValue = Number(productForm.price);
  const originalPriceValue = Number(productForm.originalPrice);
  const discountPercentage = Number.isFinite(sellingPriceValue) && Number.isFinite(originalPriceValue) && originalPriceValue > 0 && sellingPriceValue > 0
    ? Math.max(0, Math.round((1 - sellingPriceValue / originalPriceValue) * 100))
    : 0;
  return <div className="admin-shell"><aside className="admin-nav"><Link className="footer-brand" href="/">RICH LOOK MEN&apos;S COLLECTION</Link><p style={{ color: "#b8b7ae", fontSize: 10, letterSpacing: 1 }}>STORE ADMIN</p>{sections.map(item => <a key={item} href={`#${item.toLowerCase()}`} aria-current={tab === item ? "page" : undefined} onClick={() => setTab(item)} style={{ color: tab === item ? "#d6bd8b" : undefined }}>{item}</a>)}<a href="#signout" onClick={event => { event.preventDefault(); void signOut(); }}>Sign out</a><Link href="/">← View storefront</Link></aside>
    <main className="admin-main"><div className="admin-top"><div><div className="eyebrow">Store management</div><h1 className="page-title">{tab}</h1></div><Link className="button button-small" href="/">View store</Link></div>
      {message && <div className="notice">{message}</div>}{error && <div className="notice error">{error}</div>}
      {tab === "Overview" && <>
        <div className="stats admin-dashboard-stats">
          <div className="stat"><span>Total products</span><strong>{analytics.total_products}</strong></div>
          <div className="stat"><span>Total orders</span><strong>{analytics.total_orders}</strong></div>
          <div className="stat"><span>Total sales</span><strong>{formatPrice(Number(analytics.total_sales))}</strong></div>
          <div className="stat"><span>Total customers</span><strong>{analytics.total_customers}</strong></div>
          <div className="stat"><span>Low stock · under 8</span><strong>{analytics.low_stock_products}</strong></div>
          <div className="stat"><span>Out of stock</span><strong>{analytics.out_of_stock_products}</strong></div>
        </div>
        <p className="admin-subtitle admin-metric-note">Sales totals reflect non-cancelled order value; payment status is shown separately.</p>
        <div className="admin-dashboard-grid">
          <div className="admin-card"><div className="admin-card-heading"><h2>Recent orders</h2><button className="text-link admin-text-button" type="button" onClick={() => setTab("Orders")}>View all</button></div><OrderTable orders={orders.slice(0, 6)} onStatus={changeOrderStatus} /></div>
          <div className="admin-card"><div className="admin-card-heading"><h2>Low stock alerts</h2><button className="text-link admin-text-button" type="button" onClick={() => { setInventoryFilter("low"); setTab("Inventory"); }}>Review inventory</button></div>
            {lowStock.length ? lowStock.slice(0, 8).map(item => <div className="summary-line" key={item.id}><span>{item.name}<small className="admin-product-category">{item.category}</small></span><span className="status">{item.stock} left</span></div>) : <p>All active products have healthy stock.</p>}
            {outOfStock.length > 0 && <p className="admin-alert-copy">{outOfStock.length} active product{outOfStock.length === 1 ? "" : "s"} out of stock.</p>}
          </div>
        </div>
        <div className="admin-card"><div className="admin-card-heading"><h2>Best-selling products</h2><button className="text-link admin-text-button" type="button" onClick={() => setTab("Analytics")}>Sales analytics</button></div>
          {bestSellers.length ? bestSellers.map(item => <div className="summary-line" key={item.product_name}><span>{item.product_name}</span><span className="status">{item.units_sold} sold</span></div>) : <p>Sales rankings appear after the first order.</p>}
        </div>
      </>}
      {tab === "Products" && <>
        <div className="admin-card">
          <h2>{editing ? "Edit product" : "Add a product"}</h2>
          <form className="admin-form admin-product-form" onSubmit={saveProduct}>
            <div className="field"><label htmlFor="product-name">Product name</label><input id="product-name" required maxLength={150} value={productForm.name} onChange={event => setProductForm({ ...productForm, name: event.target.value })} /></div>
            <div className="field"><label htmlFor="product-sku">Product SKU</label><input id="product-sku" required maxLength={80} value={productForm.sku} onChange={event => setProductForm({ ...productForm, sku: event.target.value })} /></div>
            <div className="field"><label htmlFor="product-brand">Brand name</label><input id="product-brand" required maxLength={100} value={productForm.brand} onChange={event => setProductForm({ ...productForm, brand: event.target.value })} /></div>
            <div className="field"><label htmlFor="product-category">Category</label><select id="product-category" required value={productForm.category} onChange={event => setProductForm({ ...productForm, category: event.target.value })}>{productCategories.map(item => <option key={item} value={item}>{item}</option>)}</select></div>
            <div className="field"><label htmlFor="product-price">Selling price (INR)</label><input id="product-price" type="number" min="0.01" step="0.01" required value={productForm.price} onChange={event => setProductForm({ ...productForm, price: event.target.value })} /></div>
            <div className="field"><label htmlFor="product-original-price">Original price (INR)</label><input id="product-original-price" type="number" min="0.01" step="0.01" required value={productForm.originalPrice} onChange={event => setProductForm({ ...productForm, originalPrice: event.target.value })} /></div>
            <div className="field"><label htmlFor="product-discount">Discount percentage · calculated</label><input id="product-discount" type="text" readOnly value={discountPercentage ? `${discountPercentage}%` : "No discount"} /><small>Calculated from the selling and original prices.</small></div>
            <div className="field"><label htmlFor="product-stock">Stock quantity</label><input id="product-stock" type="number" min="0" step="1" required value={productForm.stock} onChange={event => setProductForm({ ...productForm, stock: event.target.value })} /></div>
            <div className="field wide">
              <span className="admin-field-label">Available sizes</span>
              <div className="admin-size-options">
                {sizeOptions.map(size => <label className="admin-size-option" key={size}><input type="checkbox" checked={selectedSizes.includes(size)} onChange={event => {
                  const next = event.target.checked ? [...selectedSizes, size] : selectedSizes.filter(item => item !== size);
                  setProductForm({ ...productForm, sizes: next.join(", ") });
                }} />{size}</label>)}
              </div>
            </div>
            <div className="field wide"><label htmlFor="product-colours">Available colours · comma separated</label><input id="product-colours" required value={productForm.colors} onChange={event => setProductForm({ ...productForm, colors: event.target.value })} placeholder="Black, White" /></div>
            <div className="field wide">
              <label htmlFor="product-image-urls">Image URLs · comma separated (optional)</label>
              <input id="product-image-urls" value={productForm.images} onChange={event => setProductForm({ ...productForm, images: event.target.value })} placeholder="Paste image URLs or use an upload option below" />
            </div>
            <div className="wide admin-image-upload">
              <div className="admin-image-upload-heading"><div><strong>Product images</strong><small>Gallery uploads are optimized before saving. Up to 8 images.</small></div>
                <div className="admin-image-upload-actions">
                  <label className="admin-upload-button"><ImagePlus size={16} aria-hidden="true" />Choose from gallery<input type="file" accept="image/*" multiple disabled={processingImages || savingProduct} onChange={event => void addProductImages(event)} /></label>
                  <label className="admin-upload-button admin-camera-button"><Camera size={16} aria-hidden="true" />Take a photo<input type="file" accept="image/*" capture="environment" disabled={processingImages || savingProduct} onChange={event => void addProductImages(event)} /></label>
                </div>
              </div>
              {(existingImageUrls.length > 0 || pendingImages.length > 0) && <div className="admin-image-previews">
                {existingImageUrls.map((image, index) => <div className="admin-image-preview" key={`saved-${image}-${index}`}><Image src={image} alt={`${productForm.name || "Product"} image ${index + 1}`} width={112} height={140} unoptimized /><button type="button" aria-label={`Remove image ${index + 1}`} onClick={() => setProductForm(current => ({ ...current, images: splitList(current.images).filter((_, imageIndex) => imageIndex !== index).join(", ") }))}><X size={15} /></button></div>)}
                {pendingImages.map((image, index) => <div className="admin-image-preview" key={image.id}><Image src={image.preview} alt={`New product image ${index + 1}`} width={112} height={140} unoptimized /><button type="button" aria-label={`Remove uploaded image ${index + 1}`} onClick={() => removePendingImage(image.id)}><X size={15} /></button></div>)}
              </div>}
              {processingImages && <p className="admin-image-status" role="status">Optimizing selected images…</p>}
            </div>
            <div className="field wide"><label htmlFor="product-description">Product description</label><textarea id="product-description" rows={4} required maxLength={2000} value={productForm.description} onChange={event => setProductForm({ ...productForm, description: event.target.value })} /></div>
            <div className="wide admin-product-flags">{([["is_new", "New arrival"], ["is_best_seller", "Best seller"], ["is_featured", "Featured product"], ["active", "Published / active"]] as const).map(([field, label]) => <label key={field}><input type="checkbox" checked={productForm[field]} onChange={event => setProductForm({ ...productForm, [field]: event.target.checked })} />{label}</label>)}</div>
            <div className="wide admin-product-form-actions"><button className="button" type="submit" disabled={savingProduct || processingImages}>{savingProduct ? "Saving product…" : editing ? "Save changes" : "Publish product"}</button>{editing && <button className="button button-outline" type="button" disabled={savingProduct} onClick={cancelProductEdit}>Cancel</button>}</div>
          </form>
        </div>
        <div className="admin-card">
          <div className="admin-card-heading"><h2>Product catalogue · {filteredProducts.length} of {products.length}</h2></div>
          <div className="admin-filter-bar">
            <label><span>Search products</span><input type="search" value={productSearch} onChange={event => setProductSearch(event.target.value)} placeholder="Name, SKU, brand…" /></label>
            <label><span>Category</span><select value={productCategoryFilter} onChange={event => setProductCategoryFilter(event.target.value)}><option value="">All categories</option>{Array.from(new Set(products.map(product => product.category))).sort().map(category => <option key={category} value={category}>{category}</option>)}</select></label>
            <label><span>Product status</span><select value={productStatusFilter} onChange={event => setProductStatusFilter(event.target.value)}><option value="all">All products</option><option value="active">Active</option><option value="hidden">Hidden</option><option value="low">Low stock</option><option value="out">Out of stock</option></select></label>
          </div>
          <div className="table-scroll"><table className="admin-products-table"><thead><tr><th>Product</th><th>SKU</th><th>Price · INR</th><th>Stock</th><th>Status</th><th>Actions</th></tr></thead><tbody>
            {filteredProducts.map(item => <tr key={item.id}>
              <td>{item.name}<small className="admin-product-category">{item.category}</small></td>
              <td>{item.sku}</td>
              <td><div className="admin-quick-edit"><input aria-label={`Price for ${item.name}`} type="number" min="0.01" step="0.01" value={quickEdits[item.id]?.price ?? String(item.price)} onChange={event => updateQuickEdit(item, "price", event.target.value)} /><button className="button button-small" type="button" onClick={() => void saveQuickEdit(item, "price")}>Update</button></div></td>
              <td><div className="admin-quick-edit"><input aria-label={`Stock for ${item.name}`} type="number" min="0" step="1" value={quickEdits[item.id]?.stock ?? String(item.stock)} onChange={event => updateQuickEdit(item, "stock", event.target.value)} /><button className="button button-small" type="button" onClick={() => void saveQuickEdit(item, "stock")}>Update</button></div></td>
              <td><span className="status">{item.active ? "Active" : "Hidden"}</span></td>
              <td><div className="admin-actions"><button className="button button-small" type="button" onClick={() => editProduct(item)}>Edit</button><button className="button button-small button-outline" type="button" onClick={() => void toggleProductActive(item)}>{item.active ? "Deactivate" : "Activate"}</button><button className="button button-small button-outline" type="button" onClick={() => void deleteProduct(item)}>Delete</button></div></td>
            </tr>)}
            {filteredProducts.length === 0 && <tr><td colSpan={6}>No products match these filters.</td></tr>}
          </tbody></table></div>
        </div>
      </>}
      {tab === "Inventory" && <>
        <div className="stats admin-dashboard-stats">
          <div className="stat"><span>Available units</span><strong>{availableUnits}</strong></div>
          <div className="stat"><span>Low stock · under 8</span><strong>{analytics.low_stock_products}</strong></div>
          <div className="stat"><span>Out of stock</span><strong>{analytics.out_of_stock_products}</strong></div>
          <div className="stat"><span>Tracked products</span><strong>{analytics.total_products}</strong></div>
        </div>
        <div className="admin-card">
          <div className="admin-card-heading"><h2>Inventory levels</h2><label className="admin-inline-filter"><span>Show</span><select value={inventoryFilter} onChange={event => setInventoryFilter(event.target.value as "all" | "low" | "out")}><option value="all">All products</option><option value="low">Low stock</option><option value="out">Out of stock</option></select></label></div>
          <div className="table-scroll"><table className="admin-inventory-table"><thead><tr><th>Product</th><th>SKU</th><th>Available stock</th><th>Set quantity</th><th>Reason for adjustment</th><th></th></tr></thead><tbody>
            {filteredInventory.map(item => {
              const draft = inventoryDrafts[item.id] ?? { stock: String(item.stock), reason: "" };
              return <tr key={item.id}>
                <td>{item.name}<small className="admin-product-category">{item.category}</small></td>
                <td>{item.sku}</td>
                <td><span className={`status ${item.stock === 0 ? "status-danger" : item.stock < 8 ? "status-warning" : ""}`}>{item.stock} units</span></td>
                <td><input aria-label={`New stock quantity for ${item.name}`} type="number" min="0" step="1" value={draft.stock} onChange={event => updateInventoryDraft(item, "stock", event.target.value)} /></td>
                <td><input aria-label={`Reason for stock adjustment of ${item.name}`} maxLength={160} value={draft.reason} onChange={event => updateInventoryDraft(item, "reason", event.target.value)} placeholder="Restock, correction…" /></td>
                <td><button className="button button-small" type="button" onClick={() => void saveInventoryAdjustment(item)}>Adjust</button></td>
              </tr>;
            })}
            {filteredInventory.length === 0 && <tr><td colSpan={6}>No products match this inventory filter.</td></tr>}
          </tbody></table></div>
        </div>
        <div className="admin-card"><h2>Stock adjustment history</h2>
          {inventoryAdjustments.length ? <div className="table-scroll"><table className="admin-history-table"><thead><tr><th>Date</th><th>Product</th><th>Previous</th><th>Change</th><th>New stock</th><th>Reason</th></tr></thead><tbody>
            {inventoryAdjustments.map(item => <tr key={item.id}><td>{new Date(item.created_at).toLocaleString()}</td><td>{item.product_name}</td><td>{item.quantity_before}</td><td className={item.quantity_change < 0 ? "admin-negative" : "admin-positive"}>{item.quantity_change > 0 ? "+" : ""}{item.quantity_change}</td><td>{item.quantity_after}</td><td>{item.reason}</td></tr>)}
          </tbody></table></div> : <p>No stock adjustments have been recorded yet.</p>}
        </div>
      </>}
      {tab === "Customers" && <>
        <div className="admin-card">
          <div className="admin-card-heading"><div><h2>Customers · {analytics.total_customers}</h2><p className="admin-subtitle">Registered customer accounts and order history.</p></div><label className="admin-search-control"><span>Search customers</span><input type="search" value={customerSearch} onChange={event => setCustomerSearch(event.target.value)} placeholder="Name, email, phone…" /></label></div>
          <div className="table-scroll"><table className="admin-customers-table"><thead><tr><th>Customer</th><th>Contact</th><th>Joined</th><th>Orders</th><th>Total spend</th><th>Last order</th><th></th></tr></thead><tbody>
            {filteredCustomers.map(customer => <tr key={customer.user_id}>
              <td>{customer.full_name || "Customer"}<small className="admin-product-category">{customer.user_id.slice(0, 8)}</small></td>
              <td>{customer.email}{customer.phone && <small className="admin-product-category">{customer.phone}</small>}</td>
              <td>{new Date(customer.created_at).toLocaleDateString()}</td>
              <td>{customer.order_count}</td>
              <td>{formatPrice(Number(customer.total_spend))}</td>
              <td>{customer.last_order_at ? new Date(customer.last_order_at).toLocaleDateString() : "—"}</td>
              <td><button className="button button-small button-outline" type="button" onClick={() => void viewCustomerHistory(customer)}>Order history</button></td>
            </tr>)}
            {filteredCustomers.length === 0 && <tr><td colSpan={7}>{customerSearch ? "No customers match your search." : "No customer accounts yet."}</td></tr>}
          </tbody></table></div>
          {hasMoreCustomers && <button className="button button-outline button-small admin-load-more" type="button" disabled={loadingCustomers} onClick={() => void loadMoreCustomers()}>{loadingCustomers ? "Loading customers…" : "Load more customers"}</button>}
        </div>
        {selectedCustomer && <div className="admin-card"><div className="admin-card-heading"><div><h2>Order history · {selectedCustomer.full_name || selectedCustomer.email}</h2><p className="admin-subtitle">{selectedCustomer.email} · {selectedCustomer.phone || "No phone on record"}</p></div><button className="button button-small button-outline" type="button" onClick={() => { setSelectedCustomer(null); setCustomerOrders([]); }}>Close</button></div>
          {loadingCustomerOrders ? <p>Loading customer orders…</p> : <OrderTable orders={customerOrders} onStatus={changeOrderStatus} />}
          {!loadingCustomerOrders && customerOrders.length === 0 && <p>This customer has no orders.</p>}
        </div>}
      </>}
      {tab === "Analytics" && <>
        <div className="stats admin-dashboard-stats">
          <div className="stat"><span>Today</span><strong>{formatPrice(Number(dailySales))}</strong></div>
          <div className="stat"><span>This week</span><strong>{formatPrice(Number(weeklySales))}</strong></div>
          <div className="stat"><span>This month</span><strong>{formatPrice(Number(monthlySales))}</strong></div>
        </div>
        <div className="admin-card">
          <div className="admin-card-heading"><div><h2>Revenue trends</h2><p className="admin-subtitle">Order totals from stored orders; cancelled orders are excluded.</p></div><div className="admin-segmented" role="group" aria-label="Revenue chart period">
            {(["daily", "weekly", "monthly"] as const).map(period => <button key={period} type="button" className={salesPeriod === period ? "selected" : ""} onClick={() => setSalesPeriod(period)}>{period[0].toUpperCase() + period.slice(1)}</button>)}
          </div></div>
          <div className="admin-chart-scroll"><div className="admin-sales-chart" role="img" aria-label={`${salesPeriod} sales chart`}>
            {chartData.map(point => {
              const value = Number(point.total_sales);
              const date = new Date(`${point.period_start}T00:00:00`);
              const label = salesPeriod === "daily"
                ? date.toLocaleDateString(undefined, { month: "short", day: "numeric" })
                : salesPeriod === "weekly"
                  ? `Wk ${date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
                  : date.toLocaleDateString(undefined, { month: "short", year: "2-digit" });
              const height = value > 0 ? Math.max(4, value / chartMax * 100) : 1;
              return <div className="admin-chart-column" key={point.period_start} title={`${label}: ${formatPrice(value)} · ${point.order_count} orders`}>
                <div className="admin-chart-bar-track"><span className="admin-chart-bar" style={{ height: `${height}%` }} /></div><small>{label}</small>
              </div>;
            })}
          </div></div>
          {chartData.every(point => Number(point.total_sales) === 0) && <p className="admin-subtitle">No sales recorded in this period yet.</p>}
        </div>
        <div className="admin-card"><h2>Best-selling products</h2>{bestSellers.length ? <div className="table-scroll"><table><thead><tr><th>Product</th><th>Units sold</th></tr></thead><tbody>{bestSellers.map(item => <tr key={item.product_name}><td>{item.product_name}</td><td>{item.units_sold}</td></tr>)}</tbody></table></div> : <p>No completed product sales to rank yet.</p>}</div>
      </>}
      {tab === "Settings" && <div className="admin-card admin-settings-card">
        <h2>Store settings</h2><p className="admin-subtitle">These values are saved in Supabase and used on the storefront.</p>
        <form className="admin-settings-form" onSubmit={saveStoreSettings}>
          <div className="field"><label htmlFor="store-name">Store name</label><input id="store-name" required maxLength={100} value={storeSettings.store_name} onChange={event => setStoreSettings({ ...storeSettings, store_name: event.target.value })} /></div>
          <div className="field"><label htmlFor="store-email">Store contact email</label><input id="store-email" type="email" maxLength={254} value={storeSettings.contact_email} onChange={event => setStoreSettings({ ...storeSettings, contact_email: event.target.value })} /></div>
          <div className="field"><label htmlFor="store-phone">Store contact phone</label><input id="store-phone" type="tel" maxLength={40} value={storeSettings.contact_phone} onChange={event => setStoreSettings({ ...storeSettings, contact_phone: event.target.value })} /></div>
          <div className="field"><label htmlFor="store-currency">Currency</label><select id="store-currency" value="INR" disabled><option value="INR">INR · ₹</option></select></div>
          <div className="field wide"><label htmlFor="store-address">Store contact address</label><textarea id="store-address" rows={3} maxLength={500} value={storeSettings.contact_address} onChange={event => setStoreSettings({ ...storeSettings, contact_address: event.target.value })} /></div>
          <div className="field wide"><label htmlFor="store-logo-url">Store logo URL (optional)</label><input id="store-logo-url" type="url" value={storeSettings.store_logo_url ?? ""} onChange={event => setStoreSettings({ ...storeSettings, store_logo_url: event.target.value || null })} placeholder="https://…" /></div>
          <div className="field wide"><label htmlFor="store-logo-upload">Or upload a logo</label><input id="store-logo-upload" type="file" accept="image/*" onChange={event => setStoreLogoFile(event.target.files?.[0] ?? null)} /><small>The image is optimized and stored in Supabase before the settings are saved.</small></div>
          {(storeLogoPreview || storeSettings.store_logo_url) && <div className="admin-store-logo-preview wide"><Image src={storeLogoPreview || storeSettings.store_logo_url || ""} alt={`${storeSettings.store_name} logo preview`} width={180} height={90} unoptimized /><button type="button" className="button button-small button-outline" onClick={() => { setStoreLogoFile(null); setStoreSettings({ ...storeSettings, store_logo_url: null }); }}>Remove logo</button></div>}
          <label className="admin-announcement-setting wide"><input type="checkbox" checked={storeSettings.announcement_bar_enabled} onChange={event => setStoreSettings({ ...storeSettings, announcement_bar_enabled: event.target.checked })} /><span><strong>Show announcement bar</strong><small>Toggle the storefront banner. Edit messages in the Announcements section.</small></span></label>
          <div className="wide admin-product-form-actions"><button className="button" type="submit" disabled={savingSettings}>{savingSettings ? "Saving settings…" : "Save store settings"}</button><button type="button" className="button button-outline" onClick={() => setTab("Announcements")}>Manage announcements</button></div>
        </form>
      </div>}
      {tab === "Categories" && <div className="admin-card"><h2>Category management</h2><form onSubmit={createCategory} style={{ maxWidth: 500 }}><div className="field"><label>Category name</label><input required value={newCategory} onChange={event => setNewCategory(event.target.value)} /></div><div className="field"><label>Category image (optional)</label><input type="file" accept="image/*" onChange={event => setCategoryImage(event.target.files?.[0] ?? null)} /></div><div className="admin-actions"><button className="button button-small">{editingCategory ? "Save category" : "Add category"}</button>{editingCategory && <button className="button button-small button-outline" type="button" onClick={() => { setEditingCategory(null); setNewCategory(""); setCategoryImage(null); }}>Cancel</button>}</div></form>{categoryList.map(item => <div key={item.id} className="summary-line"><span>{item.name}{item.image_url && <><br /><img src={item.image_url} alt="" style={{ width: 60, height: 45, objectFit: "cover", marginTop: 6 }} /></>}</span><div className="admin-actions"><button className="button button-small" onClick={() => { setNewCategory(item.name); setEditingCategory(item.id ?? null); }}>Edit</button><button className="button button-small button-outline" onClick={() => void removeCategory(item.id)}>Delete</button></div></div>)}</div>}
      {tab === "Announcements" && <>
        <div className="admin-card admin-announcements">
          <div className="admin-card-heading"><div><h2>{editingAnnouncement ? "Edit announcement" : "Create an announcement"}</h2><p className="admin-subtitle">Publish now or schedule a promotion. Higher priority messages appear first.</p></div></div>
          <form onSubmit={saveAnnouncement} className="admin-announcement-form">
            <div className="admin-form">
              <div className="field wide"><label htmlFor="announcement-message">Announcement message</label><textarea id="announcement-message" required maxLength={240} rows={3} value={announcementForm.message} onChange={event => setAnnouncementForm({ ...announcementForm, message: event.target.value })} placeholder="Write the message customers will see" /><small>{announcementForm.message.length}/240 characters</small></div>
              <div className="field"><label htmlFor="announcement-type">Announcement type</label><select id="announcement-type" value={announcementForm.announcement_type} onChange={event => setAnnouncementForm({ ...announcementForm, announcement_type: event.target.value as AnnouncementType })}>{announcementTypeOptions.map(option => <option value={option.value} key={option.value}>{option.label}</option>)}</select><button className="admin-inline-button" type="button" onClick={() => { const suggestion = announcementTypeOptions.find(option => option.value === announcementForm.announcement_type)?.suggestion; if (suggestion) setAnnouncementForm({ ...announcementForm, message: suggestion }); }}>Use suggested copy</button></div>
              <div className="field"><label htmlFor="announcement-priority">Priority (0–100)</label><input id="announcement-priority" type="number" min="0" max="100" step="1" required value={announcementForm.priority} onChange={event => setAnnouncementForm({ ...announcementForm, priority: event.target.value })} /><small>Higher-priority announcements scroll first.</small></div>
              <div className="field"><label htmlFor="announcement-start">Starts at (optional)</label><input id="announcement-start" type="datetime-local" value={announcementForm.starts_at} onChange={event => setAnnouncementForm({ ...announcementForm, starts_at: event.target.value })} /></div>
              <div className="field"><label htmlFor="announcement-end">Ends at (optional)</label><input id="announcement-end" type="datetime-local" value={announcementForm.ends_at} onChange={event => setAnnouncementForm({ ...announcementForm, ends_at: event.target.value })} /></div>
            </div>
            <div className="admin-actions admin-announcement-form-actions">
              <button className="button button-outline" type="button" disabled={!announcementForm.message.trim()} onClick={() => setPreviewAnnouncement(!previewAnnouncement)}>{previewAnnouncement ? "Hide preview" : "Preview"}</button>
              <button className="button" type="submit" disabled={savingAnnouncement}>{savingAnnouncement ? "Saving…" : editingAnnouncement ? "Save changes" : "Publish announcement"}</button>
              {editingAnnouncement && <button className="button button-outline" type="button" onClick={() => { setEditingAnnouncement(null); setAnnouncementForm(emptyAnnouncementForm); setPreviewAnnouncement(false); }}>Cancel edit</button>}
            </div>
          </form>
          {previewAnnouncement && <section className="admin-announcement-preview-wrap" aria-label="Announcement preview">
            <div className="admin-announcement-preview-caption"><strong>Storefront preview</strong><span>{announcementTypeOptions.find(option => option.value === announcementForm.announcement_type)?.label} · Priority {announcementForm.priority || "0"}</span></div>
            <div className="announcement admin-announcement-preview"><span>{announcementForm.message.trim()}</span></div>
          </section>}
        </div>
        <div className="admin-card">
          <div className="admin-card-heading"><div><h2>Announcements</h2><p className="admin-subtitle">Active, scheduled, and expired messages. The storefront only displays active messages within their schedule.</p></div><span className="admin-announcement-count">{announcements.length}</span></div>
          {announcements.length ? <div className="admin-announcement-list">{announcements.map(item => {
            const now = Date.now();
            const state = !item.active ? "Disabled" : item.starts_at && new Date(item.starts_at).getTime() > now ? "Scheduled" : item.ends_at && new Date(item.ends_at).getTime() < now ? "Expired" : "Active";
            const typeLabel = announcementTypeOptions.find(option => option.value === item.announcement_type)?.label ?? "Store update";
            return <article className="admin-announcement-item" key={item.id}>
              <div className="admin-announcement-item-copy">
                <div className="admin-announcement-meta"><span className={`admin-announcement-state ${state.toLowerCase()}`}>{state}</span><span>{typeLabel}</span><span>Priority {item.priority}</span></div>
                <p>{item.message}</p>
                <small>{item.starts_at ? `Starts ${new Date(item.starts_at).toLocaleString()}` : "Starts immediately"}{item.ends_at ? ` · Ends ${new Date(item.ends_at).toLocaleString()}` : " · No end date"}</small>
              </div>
              <div className="admin-actions admin-announcement-item-actions">
                <button className="button button-small" type="button" onClick={() => editAnnouncement(item)}>Edit</button>
                <button className="button button-small button-outline" type="button" onClick={() => void toggleAnnouncement(item)}>{item.active ? "Deactivate" : "Activate"}</button>
                <button className="button button-small button-outline" type="button" onClick={() => void deleteAnnouncement(item.id)}>Delete</button>
              </div>
            </article>;
          })}</div> : <p className="admin-announcement-empty">No announcements yet. Create one above to publish it to the storefront.</p>}
        </div>
      </>}
      {tab === "Coupons" && <><div className="admin-card"><h2>Create a discount coupon</h2><form onSubmit={createCoupon}><div className="admin-form"><div className="field"><label>Coupon code</label><input required maxLength={40} pattern="[A-Za-z0-9_-]+" title="Use letters, numbers, underscores, or hyphens." value={couponCode} onChange={event => setCouponCode(event.target.value.toUpperCase())} /></div><div className="field"><label>Discount type</label><select value={couponType} onChange={event => setCouponType(event.target.value as "percentage" | "fixed")}><option value="percentage">Percentage</option><option value="fixed">Fixed INR</option></select></div><div className="field"><label>Discount value</label><input type="number" min="1" step="0.01" required value={couponDiscount} onChange={event => setCouponDiscount(event.target.value)} /></div><div className="field"><label>Usage limit (optional)</label><input name="usage_limit" type="number" min="1" step="1" /></div><div className="field"><label>Starts at (optional)</label><input name="starts" type="datetime-local" /></div><div className="field"><label>Ends at (optional)</label><input name="ends" type="datetime-local" /></div></div><button className="button">Create coupon</button></form></div><div className="admin-card"><h2>Coupons</h2>{coupons.map(coupon => <div className="summary-line" key={coupon.id}><span><strong>{coupon.code}</strong> · {coupon.discount_type === "percentage" ? `${coupon.discount_value}%` : formatPrice(coupon.discount_value)} off<br /><small>{coupon.used_count} used{coupon.usage_limit ? ` of ${coupon.usage_limit}` : ""} · {coupon.active ? "Enabled" : "Disabled"}</small></span><div className="admin-actions"><button className="button button-small button-outline" onClick={() => void toggleCoupon(coupon)}>{coupon.active ? "Disable" : "Enable"}</button><button className="button button-small button-outline" onClick={() => void deleteCoupon(coupon.id)}>Delete</button></div></div>)}</div></>}
      {tab === "Orders" && <div className="admin-card">
        <div className="admin-card-heading"><div><h2>Orders · {analytics.total_orders}</h2><p className="admin-subtitle">Customer details, payment state, fulfilment and delivery information.</p></div>
          <label className="admin-inline-filter"><span>Status</span><select value={orderStatusFilter} onChange={event => setOrderStatusFilter(event.target.value)}><option value="all">All statuses</option>{["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"].map(status => <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>)}</select></label>
        </div>
        <OrderTable orders={filteredOrders} onStatus={changeOrderStatus} />
        {hasMoreOrders && <button className="button button-outline button-small admin-load-more" type="button" disabled={loadingOrders} onClick={() => void loadMoreOrders()}>{loadingOrders ? "Loading…" : "Load older orders"}</button>}
      </div>}
      {tab === "Messages" && <div className="admin-card"><h2>Customer enquiries</h2>{contactMessages.length ? contactMessages.map(item => <article key={item.id} style={{ borderBottom: "1px solid var(--line)", padding: "14px 0" }}><div className="summary-line"><strong>{item.name}</strong><small>{new Date(item.created_at).toLocaleString()}</small></div><a className="text-link" href={`mailto:${encodeURIComponent(item.email)}`}>{item.email}</a><p style={{ lineHeight: 1.7, whiteSpace: "pre-wrap" }}>{item.message}</p></article>) : <p>No customer messages yet.</p>}</div>}
    </main>
  </div>;
}

function OrderTable({ orders, onStatus }: { orders: Order[]; onStatus: (order: Order, status: string) => void }) {
  return <div className="table-scroll"><table className="admin-orders-table"><thead><tr><th>Order</th><th>Customer</th><th>Amount</th><th>Payment</th><th>Placed</th><th>Products & delivery address</th><th>Fulfilment</th></tr></thead><tbody>
    {orders.map(order => <tr key={order.id}>
      <td>#{order.id.slice(0, 8)}</td>
      <td><strong>{order.customer_name}</strong><small className="admin-product-category">{order.customer_email}</small><small className="admin-product-category">{order.phone}</small></td>
      <td>{formatPrice(Number(order.total))}</td>
      <td><span className="status">{order.payment_method.toUpperCase()}</span><small className="admin-product-category">{order.payment_status}</small></td>
      <td>{new Date(order.created_at).toLocaleDateString()}</td>
      <td><details><summary>{order.order_items?.length ?? 0} item(s) · address</summary><p className="admin-order-address">{Object.values(order.address ?? {}).filter(Boolean).join(", ")}</p>{order.order_items?.map((item, index) => <p key={`${item.product_name}-${index}`}>{item.product_name} · {item.color} / {item.size} · {item.quantity} × {formatPrice(Number(item.unit_price))}</p>)}</details></td>
      <td><select aria-label={`Order status for ${order.customer_name}`} disabled={order.status === "cancelled"} value={order.status} onChange={event => onStatus(order, event.target.value)}>{["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"].map(status => <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>)}</select></td>
    </tr>)}
    {orders.length === 0 && <tr><td colSpan={7}>No orders found.</td></tr>}
  </tbody></table></div>;
}
