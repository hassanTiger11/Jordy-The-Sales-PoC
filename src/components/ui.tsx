import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { X, ArrowUpRight, LoaderCircle, Inbox } from "lucide-react";
export function Brand({
  light = false,
  small = false,
}: {
  light?: boolean;
  small?: boolean;
}) {
  return (
    <span className={`brand ${light ? "light" : ""} ${small ? "small" : ""}`}>
      <span className="brand-mark">
        <img src="/jordy-icon.png" alt="" width="38" height="38" />
      </span>
      <span>
        jordy<span className="brand-dot">.</span>
      </span>
    </span>
  );
}
export function Busy({ text = "Working…" }: { text?: string }) {
  return (
    <span className="busy">
      <LoaderCircle className="spin" size={16} />
      {text}
    </span>
  );
}
export function Empty({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Inbox size={27} />
      </span>
      <h3>{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  );
}
export function Modal({
  open,
  onClose,
  title,
  children,
  drawer = false,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  drawer?: boolean;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog?.open) dialog?.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={`modal ${drawer ? "drawer" : ""} ${wide ? "wide" : ""}`}
      aria-label={title}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            onClose();
        }
      }}
    >
      <div className="modal-inner">
        <header className="modal-header">
          <h2>{title}</h2>
          <button
            className="icon-button"
            aria-label="Close dialog"
            onClick={onClose}
          >
            <X size={21} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
export function CompanyMark({
  name,
  index = 0,
}: {
  name: string;
  index?: number;
}) {
  return (
    <span className={`company-mark color-${index % 6}`}>
      {name
        .split(" ")
        .map((w) => w[0])
        .slice(0, 2)
        .join("")}
    </span>
  );
}
export function ExternalLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  let safe = false;
  try {
    safe = ["https:", "http:"].includes(new URL(href).protocol);
  } catch {
    /* Render unlinked text. */
  }
  return safe ? (
    <a className="text-link" href={href} target="_blank" rel="noreferrer">
      {children}
      <ArrowUpRight size={14} />
    </a>
  ) : (
    <span>{children}</span>
  );
}
export function Score({
  value,
  small = false,
}: {
  value: number;
  small?: boolean;
}) {
  return (
    <span
      className={`score ${value >= 80 ? "strong" : value >= 50 ? "medium" : "low"} ${small ? "small" : ""}`}
    >
      <span className="score-dot" />
      {value}
      <span className="score-suffix">{small ? "" : " / 100"}</span>
    </span>
  );
}
export function PageHeading({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}
