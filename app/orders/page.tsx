import { SiteFrame } from "@/components/site-frame";
import { AccountPanel } from "@/components/account-panel";
export default function OrdersPage() {
  return <SiteFrame><main className="page-shell"><div className="wrap"><div className="crumb">Home / My orders</div><AccountPanel ordersOnly /></div></main></SiteFrame>;
}
