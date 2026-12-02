import { ShieldCheck } from "lucide-react";
import { StatusPill } from "../components/StatusPill";
import { PageHeader } from "../components/ui/SakhiDesignSystem";
import { PolicyDocumentsManager } from "../components/visual-studio/PolicyDocumentsManager";

export function LegalPoliciesPage() {
  return (
    <div className="visual-studio-page">
      <PageHeader
        title="Terms & Privacy Policies"
        description="Draft, preview, publish, and version-control Sakhi Terms & Conditions and Privacy Policy documents."
        badge={
          <StatusPill tone="green">
            <ShieldCheck size={12} /> VERSIONED &amp; AUDITED
          </StatusPill>
        }
      />
      <div className="panel">
        <PolicyDocumentsManager />
      </div>
    </div>
  );
}
