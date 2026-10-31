import type { RankedLead, Report } from "../../shared/domain";
export function download(name: string, body: string, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function csvCell(value: unknown) {
  let text = String(value ?? "");
  if (/^\s*[=+@\-]|^[\t\r\n]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}
export function exportLeads(leads: RankedLead[]) {
  const rows = [
    [
      "Company",
      "Domain",
      "Industry",
      "Location",
      "Employees",
      "Fit score",
      "Buyer",
      "Role",
      "Stage",
      "Source",
    ],
    ...leads.map((l) => [
      l.company,
      l.domain,
      l.industry,
      l.location,
      l.employees,
      l.score,
      l.contacts[0]?.name,
      l.contacts[0]?.title,
      l.stage,
      l.source,
    ]),
  ];
  download(
    "jordy-leads.csv",
    rows.map((r) => r.map(csvCell).join(",")).join("\r\n"),
    "text/csv;charset=utf-8",
  );
}
export function exportReport(company: string, report: Report) {
  download(
    `${company.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-brief.md`,
    [
      `# ${company}`,
      `Generated: ${report.generatedAt} (${report.provider})`,
      "",
      report.summary,
      "",
      "## Why it fits",
      ...report.fit.map((f) => `- ${f}`),
      "",
      "## Opportunities",
      ...report.opportunities.map(
        (o) =>
          `### ${o.title} (${o.status})\n${o.detail}${o.sourceUrl ? `\nSource: ${o.sourceUrl}` : ""}`,
      ),
      "",
      "## Outreach strategy",
      ...report.strategy.map((s) => `### ${s.stage}\n${s.action}`),
      "",
      "## What to verify",
      ...report.caveats.map((c) => `- ${c}`),
      "",
      "## Sources",
      ...report.sources.map((s) => `- ${s.title}: ${s.url}`),
    ].join("\n"),
    "text/markdown;charset=utf-8",
  );
}
