import React, { useEffect, useState } from "react";
import { Check, Copy, Download, FileText } from "lucide-react";
import {
  fetchIncidents,
  fetchReportMarkdown,
  getReportDownloadUrl,
} from "../services/api";
import type { IncidentSummary } from "../types";

export function ReportsPage() {
  const [incidents, setIncidents] = useState<IncidentSummary[]>([]);
  const [selectedInvId, setSelectedInvId] = useState<string>("");
  const [markdown, setMarkdown] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetchIncidents({ page_size: 50 }).then((res) => {
      const withInv = res.items.filter((i) => i.latest_investigation_id);
      setIncidents(withInv);
      if (withInv.length > 0 && withInv[0].latest_investigation_id) {
        setSelectedInvId(withInv[0].latest_investigation_id);
      }
    });
  }, []);

  useEffect(() => {
    if (!selectedInvId) return;
    setLoading(true);
    fetchReportMarkdown(selectedInvId)
      .then((res) => setMarkdown(res.markdown))
      .finally(() => setLoading(false));
  }, [selectedInvId]);

  return (
    <div className="px-4 lg:px-8 py-6 max-w-6xl mx-auto space-y-5">
      <div className="border-b border-[#E2E8F0] pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[#0F172A]">Investigation Reports</h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Editorial engineering postmortems grounded in verified log citations.
          </p>
        </div>

        {selectedInvId && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(markdown);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              disabled={!markdown}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-white/80 hover:bg-white border border-[#E2E8F0] rounded-md text-[#334155] tm-btn-secondary disabled:opacity-50"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "Copied" : "Copy MD"}
            </button>
            <a
              href={getReportDownloadUrl(selectedInvId, "markdown")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-white/80 hover:bg-white border border-[#E2E8F0] rounded-md text-[#334155] tm-btn-secondary"
            >
              <Download className="w-3.5 h-3.5" /> Export Markdown
            </a>
            <a
              href={getReportDownloadUrl(selectedInvId, "pdf")}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs bg-[#4F46E5] hover:bg-[#4338CA] text-white rounded-md tm-btn-primary"
            >
              <Download className="w-3.5 h-3.5" /> Export PDF
            </a>
          </div>
        )}
      </div>

      {incidents.length === 0 ? (
        <div className="p-8 tm-card rounded-xl text-center text-xs text-[#64748B]">
          <FileText className="w-6 h-6 text-[#94A3B8] mx-auto mb-2" />
          No completed investigations yet. Run an investigation to generate reports.
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <label className="text-xs text-[#475569]">Select Investigation:</label>
            <select
              value={selectedInvId}
              onChange={(e) => setSelectedInvId(e.target.value)}
              className="px-3 py-1.5 text-xs bg-white border border-[#E2E8F0] rounded-md text-[#0F172A]"
            >
              {incidents.map((inc) => (
                <option key={inc.id} value={inc.latest_investigation_id || ""}>
                  {inc.incident_code} — {inc.title}
                </option>
              ))}
            </select>
          </div>

          <div className="tm-card rounded-xl p-6">
            {loading ? (
              <div className="text-xs text-[#64748B]">Generating report...</div>
            ) : (
              <pre className="font-mono text-xs text-[#0F172A] whitespace-pre-wrap leading-relaxed">
                {markdown}
              </pre>
            )}
          </div>
        </>
      )}
    </div>
  );
}
