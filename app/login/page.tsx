import Link from "next/link";
import { SiteFrame } from "@/components/site-frame";
import { AuthForm } from "@/components/auth-form";
export default function LoginPage() {
  return <SiteFrame><main className="page-shell">  <div className="wrap"><div className="form-card"><AuthForm mode="login" /><p>New to RICH LOOK MEN&apos;S COLLECTION? <Link href="/register" className="text-link">Create an account</Link></p></div></div></main></SiteFrame>;
}
