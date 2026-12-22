import React, { useEffect, useState } from "react";
import { Download, FileText } from "lucide-react";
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
    <div className="p-5 max-w-5xl mx-auto space-y-4">
      <div className="border-b border-[#263247] pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Investigation Reports</h1>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Editorial engineering postmortems grounded in verified log citations.
          </p>
        </div>

        {selectedInvId && (
          <div className="flex items-center gap-2">
            <a
              href={getReportDownloadUrl(selectedInvId, "markdown")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#151D2E] hover:bg-[#1E293B] border border-[#263247] rounded"
            >
              <Download className="w-3.5 h-3.5" /> Export Markdown
            </a>
            <a
              href={getReportDownloadUrl(selectedInvId, "pdf")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#6366F1] hover:bg-[#5558E6] text-white rounded"
            >
              <Download className="w-3.5 h-3.5" /> Export PDF
            </a>
          </div>
        )}
      </div>

      {incidents.length === 0 ? (
        <div className="p-8 bg-[#111827] border border-[#263247] rounded text-center text-xs text-[#94A3B8]">
          <FileText className="w-6 h-6 text-[#64748B] mx-auto mb-2" />
          No completed investigations yet. Run an investigation to generate reports.
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <label className="text-xs text-[#94A3B8]">Select Investigation:</label>
            <select
              value={selectedInvId}
              onChange={(e) => setSelectedInvId(e.target.value)}
              className="px-3 py-1.5 text-xs bg-[#111827] border border-[#263247] rounded text-[#F8FAFC]"
            >
              {incidents.map((inc) => (
                <option key={inc.id} value={inc.latest_investigation_id || ""}>
                  {inc.incident_code} — {inc.title}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-[#111827] border border-[#263247] rounded p-6">
            {loading ? (
              <div className="text-xs text-[#94A3B8]">Generating report...</div>
            ) : (
              <pre className="font-mono text-xs text-[#E2E8F0] whitespace-pre-wrap leading-relaxed">
                {markdown}
              </pre>
            )}
          </div>
        </>
      )}
    </div>
  );
}
