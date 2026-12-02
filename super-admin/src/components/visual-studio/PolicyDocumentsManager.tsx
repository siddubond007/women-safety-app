import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileText,
  History,
  PenSquare,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
} from "lucide-react";
import { StatusPill } from "../StatusPill";
import { FeedbackBanner, StateCard } from "../ui/SakhiDesignSystem";
import { AdminApiError } from "../../services/api/adminApi";
import { policyDocumentsService } from "../../services/policyDocumentsService";
import type {
  ManagedPolicyDocumentType,
  PolicyDocumentDraft,
  PolicyDocumentsWorkspaceResponse,
} from "../../types/visualConfig";

function SafeMarkdownPreview({ markdown }: { markdown: string }) {
  const blocks = useMemo(() => {
    const lines = markdown.split(/\r?\n/);
    const elements: Array<{ type: "h1" | "h2" | "h3" | "li" | "p"; text: string }> = [];
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line.startsWith("### ")) {
        elements.push({ type: "h3", text: line.slice(4) });
      } else if (line.startsWith("## ")) {
        elements.push({ type: "h2", text: line.slice(3) });
      } else if (line.startsWith("# ")) {
        elements.push({ type: "h1", text: line.slice(2) });
      } else if (line.startsWith("- ") || line.startsWith("* ")) {
        elements.push({ type: "li", text: line.slice(2) });
      } else {
        elements.push({ type: "p", text: line });
      }
    }
    return elements;
  }, [markdown]);

  return (
    <div
      style={{
        background: "var(--surface-soft, #faf7fb)",
        border: "1px solid var(--border)",
        borderRadius: "12px",
        padding: "16px 18px",
        maxHeight: "420px",
        overflowY: "auto",
        lineHeight: 1.6,
        fontSize: "13.5px",
      }}
    >
      {blocks.map((block, index) => {
        if (block.type === "h1") {
          return (
            <h3 key={index} style={{ margin: "0 0 10px", fontSize: "18px" }}>
              {block.text}
            </h3>
          );
        }
        if (block.type === "h2") {
          return (
            <h4 key={index} style={{ margin: "14px 0 6px", fontSize: "15px" }}>
              {block.text}
            </h4>
          );
        }
        if (block.type === "h3") {
          return (
            <strong key={index} style={{ display: "block", margin: "10px 0 4px" }}>
              {block.text}
            </strong>
          );
        }
        if (block.type === "li") {
          return (
            <div key={index} style={{ paddingLeft: "14px", marginBottom: "4px" }}>
              • {block.text.replace(/\*\*(.*?)\*\*/g, "$1")}
            </div>
          );
        }
        return (
          <p key={index} style={{ margin: "0 0 8px" }}>
            {block.text.replace(/\*\*(.*?)\*\*/g, "$1")}
          </p>
        );
      })}
    </div>
  );
}

interface PolicyDocumentsManagerProps {
  compact?: boolean;
  onWorkspaceChange?: (workspace: PolicyDocumentsWorkspaceResponse) => void;
}

export function PolicyDocumentsManager({
  compact = false,
  onWorkspaceChange,
}: PolicyDocumentsManagerProps) {
  const [workspace, setWorkspace] = useState<PolicyDocumentsWorkspaceResponse | null>(null);
  const [activeType, setActiveType] = useState<ManagedPolicyDocumentType>("TERMS");
  const [viewMode, setViewMode] = useState<"edit" | "preview" | "history">("edit");
  const [drafts, setDrafts] = useState<Record<ManagedPolicyDocumentType, PolicyDocumentDraft> | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [changeNotes, setChangeNotes] = useState("");
  const [conflictMessage, setConflictMessage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(
    null,
  );

  const onWorkspaceChangeRef = useRef(onWorkspaceChange);
  useEffect(() => {
    onWorkspaceChangeRef.current = onWorkspaceChange;
  }, [onWorkspaceChange]);

  useEffect(() => {
    let mounted = true;
    policyDocumentsService
      .loadWorkspace()
      .then((res) => {
        if (!mounted) return;
        setWorkspace(res);
        onWorkspaceChangeRef.current?.(res);
        setDrafts({
          TERMS: { ...res.documents.TERMS.draft },
          PRIVACY: { ...res.documents.PRIVACY.draft },
        });
      })
      .catch((err) => {
        if (!mounted) return;
        setFeedback({
          tone: "error",
          message: err instanceof Error ? err.message : "Failed to load legal policy documents.",
        });
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  async function reloadWorkspace() {
    setReloading(true);
    setFeedback(null);
    try {
      const res = await policyDocumentsService.loadWorkspace();
      setWorkspace(res);
      onWorkspaceChange?.(res);
      setDrafts({
        TERMS: { ...res.documents.TERMS.draft },
        PRIVACY: { ...res.documents.PRIVACY.draft },
      });
      setConflictMessage(null);
      setPublishModalOpen(false);
      setFeedback({ tone: "success", message: "Reloaded latest Terms & Privacy Policy state." });
    } catch (err) {
      setFeedback({
        tone: "error",
        message: err instanceof Error ? err.message : "Failed to reload policy documents.",
      });
    } finally {
      setReloading(false);
    }
  }

  function handleMutationError(err: unknown, fallback: string) {
    const message = err instanceof Error ? err.message : fallback;
    if (err instanceof AdminApiError && err.statusCode === 409) {
      setConflictMessage(message);
    }
    setFeedback({ tone: "error", message });
  }

  if (loading || !workspace || !drafts) {
    return (
      <StateCard
        variant="loading"
        title="Loading Legal Policy Documents..."
        message="Fetching published Terms & Conditions, Privacy Policy, and version history."
      />
    );
  }

  const activeDoc = workspace.documents[activeType];
  const activeDraft = drafts[activeType];
  const hasUnsavedDraftChanges =
    activeDraft.title !== activeDoc.draft.title ||
    activeDraft.versionLabel !== activeDoc.draft.versionLabel ||
    activeDraft.summary !== activeDoc.draft.summary ||
    activeDraft.bodyMarkdown !== activeDoc.draft.bodyMarkdown;

  function updateDraftField<K extends keyof PolicyDocumentDraft>(
    key: K,
    value: PolicyDocumentDraft[K],
  ) {
    setDrafts((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        [activeType]: {
          ...prev[activeType],
          [key]: value,
        },
      };
    });
  }

  async function handleSaveDraft() {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await policyDocumentsService.saveDraft(activeType, {
        title: activeDraft.title,
        versionLabel: activeDraft.versionLabel,
        summary: activeDraft.summary,
        bodyMarkdown: activeDraft.bodyMarkdown,
        expectedDraftRevision: activeDoc.draftRevision,
      });
      setWorkspace(res);
      onWorkspaceChange?.(res);
      setDrafts({
        TERMS: { ...res.documents.TERMS.draft },
        PRIVACY: { ...res.documents.PRIVACY.draft },
      });
      setConflictMessage(null);
      setFeedback({
        tone: "success",
        message: `Saved ${activeType === "TERMS" ? "Terms & Conditions" : "Privacy Policy"} draft (rev #${res.documents[activeType].draftRevision}).`,
      });
    } catch (err) {
      handleMutationError(err, "Failed to save policy draft.");
    } finally {
      setSaving(false);
    }
  }

  async function handlePublish() {
    setPublishing(true);
    setFeedback(null);
    try {
      const res = await policyDocumentsService.publish(activeType, {
        title: activeDraft.title,
        versionLabel: activeDraft.versionLabel,
        summary: activeDraft.summary,
        bodyMarkdown: activeDraft.bodyMarkdown,
        changeNotes: changeNotes.trim() || `Published ${activeType} ${activeDraft.versionLabel}`,
        expectedDraftRevision: activeDoc.draftRevision,
      });
      setWorkspace(res);
      onWorkspaceChange?.(res);
      setDrafts({
        TERMS: { ...res.documents.TERMS.draft },
        PRIVACY: { ...res.documents.PRIVACY.draft },
      });
      setConflictMessage(null);
      setPublishModalOpen(false);
      setChangeNotes("");
      setFeedback({
        tone: "success",
        message: `Published ${activeType === "TERMS" ? "Terms & Conditions" : "Privacy Policy"} ${res.documents[activeType].published.version} (SHA-256 ${res.documents[activeType].published.contentHash.slice(0, 12)}…).`,
      });
    } catch (err) {
      handleMutationError(err, "Failed to publish policy document.");
    } finally {
      setPublishing(false);
    }
  }

  async function handleRestore(version: string) {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await policyDocumentsService.restoreVersion(
        activeType,
        version,
        activeDoc.draftRevision,
      );
      setWorkspace(res);
      onWorkspaceChange?.(res);
      setDrafts({
        TERMS: { ...res.documents.TERMS.draft },
        PRIVACY: { ...res.documents.PRIVACY.draft },
      });
      setConflictMessage(null);
      setViewMode("edit");
      setFeedback({
        tone: "success",
        message: `Loaded historical version ${version} into draft. Review and publish when ready.`,
      });
    } catch (err) {
      handleMutationError(err, "Failed to restore historical policy version.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="vs-section">
      {!compact && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
          <div>
            <h2 style={{ display: "flex", alignItems: "center", gap: "8px", margin: 0 }}>
              <FileText size={18} /> Terms &amp; Conditions and Privacy Policy
            </h2>
            <p className="vs-hint" style={{ marginTop: "4px" }}>
              Versioned legal documents synced atomically with PostgreSQL <code>policy_document_versions</code> and member consent records.
            </p>
          </div>
          <button
            type="button"
            className="button button--secondary"
            disabled={reloading}
            onClick={reloadWorkspace}
          >
            <RefreshCw size={14} /> {reloading ? "Syncing..." : "Refresh"}
          </button>
        </div>
      )}

      {conflictMessage && (
        <div
          className="panel"
          role="alert"
          style={{
            borderColor: "var(--warning, #d97706)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <AlertTriangle size={17} />
            <span>{conflictMessage}</span>
          </div>
          <button type="button" className="button button--primary" onClick={reloadWorkspace}>
            <RefreshCw size={13} /> Reload Latest
          </button>
        </div>
      )}

      {feedback && (
        <FeedbackBanner
          tone={feedback.tone}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      <div style={{ display: "flex", justifyContent: "space-between", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
        <div className="vmp-segmented" role="tablist" aria-label="Legal document type">
          <button
            type="button"
            role="tab"
            aria-selected={activeType === "TERMS"}
            className={activeType === "TERMS" ? "vmp-seg-btn vmp-seg-btn--active" : "vmp-seg-btn"}
            onClick={() => setActiveType("TERMS")}
          >
            Terms &amp; Conditions ({workspace.documents.TERMS.published.version})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeType === "PRIVACY"}
            className={activeType === "PRIVACY" ? "vmp-seg-btn vmp-seg-btn--active" : "vmp-seg-btn"}
            onClick={() => setActiveType("PRIVACY")}
          >
            Privacy Policy ({workspace.documents.PRIVACY.published.version})
          </button>
        </div>

        <div className="vmp-segmented" role="tablist" aria-label="Editor view mode">
          <button
            type="button"
            className={viewMode === "edit" ? "vmp-seg-btn vmp-seg-btn--active" : "vmp-seg-btn"}
            onClick={() => setViewMode("edit")}
          >
            <PenSquare size={12} /> Editor
          </button>
          <button
            type="button"
            className={viewMode === "preview" ? "vmp-seg-btn vmp-seg-btn--active" : "vmp-seg-btn"}
            onClick={() => setViewMode("preview")}
          >
            <Eye size={12} /> Preview
          </button>
          <button
            type="button"
            className={viewMode === "history" ? "vmp-seg-btn vmp-seg-btn--active" : "vmp-seg-btn"}
            onClick={() => setViewMode("history")}
          >
            <History size={12} /> History ({activeDoc.history.length})
          </button>
        </div>
      </div>

      <div
        className="vs-slide-card"
        style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <StatusPill tone="green">
              <ShieldCheck size={11} /> LIVE {activeDoc.published.version}
            </StatusPill>
            <StatusPill tone="neutral">DRAFT REV #{activeDoc.draftRevision}</StatusPill>
            <small style={{ color: "var(--muted)" }}>
              SHA-256: <code>{activeDoc.published.contentHash.slice(0, 16)}…</code>
            </small>
          </div>
          <small style={{ display: "block", marginTop: "4px", color: "var(--muted)" }}>
            Effective {new Date(activeDoc.published.effectiveAt).toLocaleString()} • Published by{" "}
            {activeDoc.published.publishedBy}
          </small>
        </div>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="button button--secondary"
            disabled={!hasUnsavedDraftChanges || saving}
            onClick={handleSaveDraft}
          >
            <Save size={14} /> {saving ? "Saving..." : "Save Draft"}
          </button>
          <button
            type="button"
            className="button button--primary"
            disabled={publishing || saving}
            onClick={() => setPublishModalOpen(true)}
          >
            <Send size={14} /> Publish {activeDraft.versionLabel}
          </button>
        </div>
      </div>

      {viewMode === "edit" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <div className="vs-upload-grid">
            <label className="vs-field">
              <span>Document Title</span>
              <input
                type="text"
                maxLength={140}
                value={activeDraft.title}
                onChange={(e) => updateDraftField("title", e.target.value)}
              />
            </label>
            <label className="vs-field">
              <span>Target Version Label (e.g. v2.0, 2026.12)</span>
              <input
                type="text"
                maxLength={64}
                value={activeDraft.versionLabel}
                onChange={(e) => updateDraftField("versionLabel", e.target.value)}
              />
            </label>
          </div>

          <label className="vs-field">
            <span>Executive Summary (shown in mobile app consent modal)</span>
            <input
              type="text"
              maxLength={300}
              value={activeDraft.summary}
              onChange={(e) => updateDraftField("summary", e.target.value)}
            />
          </label>

          <label className="vs-field">
            <span>Policy Content (Structured Markdown: # Headings, ## Sections, - Bullet points)</span>
            <textarea
              rows={14}
              value={activeDraft.bodyMarkdown}
              onChange={(e) => updateDraftField("bodyMarkdown", e.target.value)}
              style={{
                width: "100%",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                fontSize: "13px",
                padding: "12px",
                borderRadius: "10px",
                border: "1px solid var(--border)",
                resize: "vertical",
              }}
            />
          </label>
        </div>
      )}

      {viewMode === "preview" && (
        <div>
          <p className="vs-hint">
            Formatted mobile preview for <strong>{activeDraft.title}</strong> ({activeDraft.versionLabel}):
          </p>
          <SafeMarkdownPreview markdown={activeDraft.bodyMarkdown} />
        </div>
      )}

      {viewMode === "history" && (
        <div className="vs-history-list">
          {activeDoc.history.map((item) => (
            <div key={`${item.documentType}-${item.version}`} className="vs-history-row">
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <strong>
                    {item.version} — {item.title}
                  </strong>
                  {item.status === "PUBLISHED" ? (
                    <StatusPill tone="green">
                      <CheckCircle2 size={11} /> PUBLISHED
                    </StatusPill>
                  ) : (
                    <StatusPill tone="neutral">RETIRED</StatusPill>
                  )}
                </div>
                <p style={{ margin: "4px 0 2px", fontSize: "13px" }}>{item.changeNotes}</p>
                <small style={{ color: "var(--muted)" }}>
                  Published by {item.publishedBy} • {new Date(item.effectiveAt).toLocaleString()} •
                  SHA-256 <code>{item.contentHash.slice(0, 12)}…</code>
                </small>
              </div>
              <button
                type="button"
                className="button button--secondary"
                disabled={saving}
                onClick={() => handleRestore(item.version)}
              >
                <RotateCcw size={13} /> Load to Draft
              </button>
            </div>
          ))}
        </div>
      )}

      {publishModalOpen && (
        <div className="vs-modal-backdrop" role="dialog" aria-modal="true" aria-label="Publish Policy Document">
          <div className="panel vs-modal">
            <h3>
              Publish {activeType === "TERMS" ? "Terms & Conditions" : "Privacy Policy"}{" "}
              {activeDraft.versionLabel}?
            </h3>
            <p>
              This retires previous live versions, records a cryptographically hashed{" "}
              <code>PolicyDocumentVersion</code> row in PostgreSQL, and updates the live mobile app legal links immediately.
            </p>
            <label className="vs-field">
              <span>Audit Change Notes</span>
              <input
                type="text"
                placeholder="e.g., Updated DPDP safety data disclosure and grievance section"
                value={changeNotes}
                onChange={(e) => setChangeNotes(e.target.value)}
              />
            </label>
            <div className="vs-modal__actions">
              <button
                type="button"
                className="button button--secondary"
                disabled={publishing}
                onClick={() => setPublishModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="button button--primary"
                disabled={publishing}
                onClick={handlePublish}
              >
                <Send size={14} /> {publishing ? "Publishing..." : "Confirm & Publish"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
