import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, Inbox, RefreshCw } from "lucide-react";

interface PageHeaderProps {
  title: string;
  description?: string;
  badge?: ReactNode;
  actions?: ReactNode;
}

export function PageHeader({ title, description, badge, actions }: PageHeaderProps) {
  return (
    <header className="sakhi-page-header">
      <div className="sakhi-page-header__copy">
        <div className="sakhi-page-header__title-row">
          <h1>{title}</h1>
          {badge}
        </div>
        {description && <p className="sakhi-page-header__desc">{description}</p>}
      </div>
      {actions && <div className="sakhi-page-header__actions">{actions}</div>}
    </header>
  );
}

interface StateCardProps {
  variant: "loading" | "empty" | "error";
  title: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}

export function StateCard({
  variant,
  title,
  message,
  onRetry,
  retryLabel = "Retry",
}: StateCardProps) {
  const Icon =
    variant === "error" ? AlertCircle : variant === "empty" ? Inbox : RefreshCw;

  return (
    <div
      className={`sakhi-state-card sakhi-state-card--${variant}`}
      role={variant === "error" ? "alert" : "status"}
    >
      <div className="sakhi-state-card__icon">
        <Icon size={22} className={variant === "loading" ? "sakhi-spin" : undefined} />
      </div>
      <strong>{title}</strong>
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="button button--secondary" onClick={onRetry}>
          <RefreshCw size={14} /> {retryLabel}
        </button>
      )}
    </div>
  );
}

interface FeedbackBannerProps {
  tone: "success" | "error";
  message: string;
  onDismiss?: () => void;
}

export function FeedbackBanner({ tone, message, onDismiss }: FeedbackBannerProps) {
  const Icon = tone === "success" ? CheckCircle2 : AlertCircle;
  return (
    <div
      className={`sakhi-feedback-banner sakhi-feedback-banner--${tone}`}
      role={tone === "error" ? "alert" : "status"}
    >
      <Icon size={17} />
      <span>{message}</span>
      {onDismiss && (
        <button
          type="button"
          className="sakhi-feedback-banner__close"
          onClick={onDismiss}
          aria-label="Dismiss message"
        >
          ×
        </button>
      )}
    </div>
  );
}
