import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, CheckCircle2, FileText, Play, Upload, X } from "lucide-react";
import {
  createIncident,
  triggerInvestigation,
  uploadIncidentFiles,
} from "../services/api";
import type { Severity, SourceFile } from "../types";

const ALLOWED_EXT = [".log", ".txt", ".jsonl", ".json"];

export function NewInvestigationPage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [severity, setSeverity] = useState<Severity>("HIGH");
  const [environment, setEnvironment] = useState("production");
  const [files, setFiles] = useState<File[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [parsedFiles, setParsedFiles] = useState<SourceFile[]>([]);

  const validateAndAddFiles = (incoming: FileList | File[]) => {
    setError(null);
    const next: File[] = [...files];
    for (const f of Array.from(incoming)) {
      const ext = "." + (f.name.split(".").pop()?.toLowerCase() || "");
      if (!ALLOWED_EXT.includes(ext)) {
        setError(`Unsupported file '${f.name}'. Allowed: ${ALLOWED_EXT.join(", ")}`);
        continue;
      }
      if (f.size > 10 * 1024 * 1024) {
        setError(`File '${f.name}' exceeds 10 MB limit.`);
        continue;
      }
      if (!next.some((x) => x.name === f.name && x.size === f.size)) {
        next.push(f);
      }
    }
    setFiles(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Please enter an incident title.");
      return;
    }
    if (files.length === 0) {
      setError("Please attach at least one log file (.log, .txt, .jsonl, .json).");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      setStatusMsg("Creating incident record...");
      const inc = await createIncident({
        title: title.trim(),
        description: description.trim() || undefined,
        severity,
        environment: environment.trim() || undefined,
      });

      setStatusMsg("Uploading & parsing log files...");
      const uploaded = await uploadIncidentFiles(inc.id, files, setUploadProgress);
      setParsedFiles(uploaded);

      setStatusMsg("Running deterministic correlation & AI investigation...");
      await triggerInvestigation(inc.id);

      navigate(`/incidents/${inc.id}/investigation`);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        "Failed to create and investigate incident.";
      setError(msg);
      setStatusMsg(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="px-4 lg:px-8 py-6 max-w-4xl mx-auto space-y-5">
      <div className="border-b border-[#E2E8F0] pb-4">
        <h1 className="text-lg font-semibold tracking-tight text-[#0F172A]">New Investigation</h1>
        <p className="text-xs text-[#64748B] mt-0.5">
          Create an incident, upload application logs, and launch evidence-grounded root-cause analysis.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="tm-card rounded-xl p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1.5">
              Incident Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Production API 500 Spike on /orders"
              className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#4F46E5] focus:bg-white transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1.5">
              Description & Symptoms
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe observed impact, alerts, or recent deployments..."
              className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#4F46E5] focus:bg-white transition-all"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1.5">
                Severity
              </label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as Severity)}
                className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#0F172A] focus:outline-none focus:border-[#4F46E5]"
              >
                <option value="CRITICAL">CRITICAL</option>
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="LOW">LOW</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1.5">
                Environment
              </label>
              <input
                type="text"
                value={environment}
                onChange={(e) => setEnvironment(e.target.value)}
                placeholder="production / staging"
                className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#0F172A] focus:outline-none focus:border-[#4F46E5]"
              />
            </div>
          </div>
        </div>

        {/* Drag and Drop File Upload */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            validateAndAddFiles(e.dataTransfer.files);
          }}
          className={`bg-white border-2 border-dashed rounded-xl p-7 text-center transition-all ${
            dragActive ? "border-[#4F46E5] bg-[#EEF2FF]/40" : "border-[#CBD5E1] hover:border-[#94A3B8]"
          }`}
        >
          <Upload className="w-6 h-6 text-[#4F46E5] mx-auto mb-2" />
          <p className="text-xs font-medium text-[#0F172A]">
            Drag and drop log files here, or browse
          </p>
          <p className="text-[11px] text-[#64748B] mt-1 font-mono">
            Supported: .log, .txt, .jsonl, .json (max 10 MB per file)
          </p>
          <label className="inline-block mt-3 px-3.5 py-1.5 text-xs font-medium bg-[#F8FAFC] hover:bg-white border border-[#E2E8F0] rounded-md cursor-pointer text-[#334155] tm-btn-secondary">
            Select Files
            <input
              type="file"
              multiple
              accept=".log,.txt,.jsonl,.json"
              className="hidden"
              onChange={(e) => e.target.files && validateAndAddFiles(e.target.files)}
            />
          </label>
        </div>

        {files.length > 0 && (
          <div className="tm-card rounded-xl divide-y divide-[#F1F5F9] overflow-hidden">
            <div className="px-4 py-2 text-[11px] font-mono uppercase text-[#64748B] bg-[#F8FAFC]">
              Queued Log Files ({files.length})
            </div>
            {files.map((f, idx) => (
              <div
                key={`${f.name}-${idx}`}
                className="px-4 py-2.5 flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-3.5 h-3.5 text-[#4F46E5]" />
                  <span className="font-mono truncate text-[#0F172A]">{f.name}</span>
                  <span className="text-[#64748B] font-mono text-[11px]">
                    ({(f.size / 1024).toFixed(1)} KB)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setFiles(files.filter((_, i) => i !== idx))}
                  className="text-[#94A3B8] hover:text-[#DC2626] transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {error && (
          <div className="p-3 flex items-center gap-2 text-xs bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] rounded-md">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {statusMsg && (
          <div className="tm-card p-3.5 rounded-lg space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#0F172A] font-medium">{statusMsg}</span>
              <span className="font-mono text-[#4F46E5]">{uploadProgress}%</span>
            </div>
            <div className="w-full h-1.5 bg-[#E2E8F0] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#4F46E5] transition-all"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {parsedFiles.length > 0 && (
          <div className="p-3 bg-[#F0FDF4] border border-[#BBF7D0] rounded-md text-xs flex items-center gap-2 text-[#15803D]">
            <CheckCircle2 className="w-4 h-4" />
            <span>Parsed {parsedFiles.length} file(s) successfully.</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#4F46E5] hover:bg-[#4338CA] text-white rounded-md tm-btn-primary disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            {submitting ? "Investigating..." : "Upload Logs & Start Investigation"}
          </button>
        </div>
      </form>
    </div>
  );
}
