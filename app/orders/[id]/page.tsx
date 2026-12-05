import { SiteFrame } from "@/components/site-frame";
import { OrderTracking } from "@/components/order-tracking";

export default async function OrderDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ placed?: string }> }) {
  const [{ id }, { placed }] = await Promise.all([params, searchParams]);
  return <SiteFrame><main className="page-shell"><div className="wrap"><div className="crumb">Home / My orders / Tracking</div><OrderTracking orderId={id} newlyPlaced={placed === "1"} /></div></main></SiteFrame>;
}
