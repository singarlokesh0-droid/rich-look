import { SiteFrame } from "@/components/site-frame";
import { ForgotPasswordForm } from "@/components/password-reset-form";

export default function ForgotPasswordPage() {
  return <SiteFrame><main className="page-shell"><div className="wrap"><div className="form-card"><ForgotPasswordForm /></div></div></main></SiteFrame>;
}
