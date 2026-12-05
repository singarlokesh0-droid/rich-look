import { SiteFrame } from "@/components/site-frame";
import { CheckoutForm } from "@/components/checkout-form";
export default function CheckoutPage() {
  return <SiteFrame><main className="page-shell"><div className="wrap"><div className="crumb">Home / Bag / Checkout</div><CheckoutForm /></div></main></SiteFrame>;
}
