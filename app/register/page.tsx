import Link from "next/link";
import { SiteFrame } from "@/components/site-frame";
import { AuthForm } from "@/components/auth-form";
export default function RegisterPage() {
  return <SiteFrame><main className="page-shell"><div className="wrap"><div className="form-card"><AuthForm mode="register" /><p>Already with us? <Link href="/login" className="text-link">Sign in</Link></p></div></div></main></SiteFrame>;
}
