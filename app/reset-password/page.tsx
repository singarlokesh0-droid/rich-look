import { SiteFrame } from "@/components/site-frame";
import { ResetPasswordForm } from "@/components/password-reset-form";

export default function ResetPasswordPage() {
  return <SiteFrame><main className="page-shell"><div className="wrap"><div className="form-card"><ResetPasswordForm /></div></div></main></SiteFrame>;
}
