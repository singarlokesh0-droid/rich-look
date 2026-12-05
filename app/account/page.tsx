import { SiteFrame } from "@/components/site-frame";
import { AccountPanel } from "@/components/account-panel";
export default function AccountPage() {
  return <SiteFrame><main className="page-shell"><div className="wrap"><div className="crumb">Home / My account</div><AccountPanel /></div></main></SiteFrame>;
}
