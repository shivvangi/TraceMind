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
    <div className="p-5 max-w-3xl mx-auto space-y-5">
      <div className="border-b border-[#263247] pb-4">
        <h1 className="text-lg font-semibold tracking-tight">New Investigation</h1>
        <p className="text-xs text-[#94A3B8] mt-0.5">
          Create an incident, upload application logs, and launch evidence-grounded root-cause analysis.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="bg-[#111827] border border-[#263247] rounded p-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#F8FAFC] mb-1">
              Incident Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Production API 500 Spike on /orders"
              className="w-full px-3 py-1.5 text-xs bg-[#0B0F19] border border-[#263247] rounded text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#6366F1]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#F8FAFC] mb-1">
              Description & Symptoms
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe observed impact, alerts, or recent deployments..."
              className="w-full px-3 py-1.5 text-xs bg-[#0B0F19] border border-[#263247] rounded text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#6366F1]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#F8FAFC] mb-1">
                Severity
              </label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as Severity)}
                className="w-full px-3 py-1.5 text-xs bg-[#0B0F19] border border-[#263247] rounded text-[#F8FAFC]"
              >
                <option value="CRITICAL">CRITICAL</option>
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="LOW">LOW</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#F8FAFC] mb-1">
                Environment
              </label>
              <input
                type="text"
                value={environment}
                onChange={(e) => setEnvironment(e.target.value)}
                placeholder="production / staging"
                className="w-full px-3 py-1.5 text-xs bg-[#0B0F19] border border-[#263247] rounded text-[#F8FAFC]"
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
          className={`bg-[#111827] border-2 border-dashed rounded p-6 text-center transition-colors ${
            dragActive ? "border-[#6366F1] bg-[#151D2E]" : "border-[#263247]"
          }`}
        >
          <Upload className="w-6 h-6 text-[#94A3B8] mx-auto mb-2" />
          <p className="text-xs font-medium text-[#F8FAFC]">
            Drag and drop log files here, or browse
          </p>
          <p className="text-[11px] text-[#94A3B8] mt-1 font-mono">
            Supported: .log, .txt, .jsonl, .json (max 10 MB per file)
          </p>
          <label className="inline-block mt-3 px-3 py-1.5 text-xs font-medium bg-[#151D2E] hover:bg-[#1E293B] border border-[#263247] rounded cursor-pointer">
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

        {/* Selected Files List */}
        {files.length > 0 && (
          <div className="bg-[#111827] border border-[#263247] rounded divide-y divide-[#263247]">
            <div className="px-4 py-2 text-[11px] font-mono uppercase text-[#94A3B8]">
              Queued Log Files ({files.length})
            </div>
            {files.map((f, idx) => (
              <div
                key={`${f.name}-${idx}`}
                className="px-4 py-2 flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-3.5 h-3.5 text-[#818CF8]" />
                  <span className="font-mono truncate">{f.name}</span>
                  <span className="text-[#94A3B8] font-mono text-[11px]">
                    ({(f.size / 1024).toFixed(1)} KB)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setFiles(files.filter((_, i) => i !== idx))}
                  className="text-[#94A3B8] hover:text-[#EF4444]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {error && (
          <div className="p-3 flex items-center gap-2 text-xs bg-[#EF4444]/10 border border-[#EF4444]/30 text-[#FCA5A5] rounded">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {statusMsg && (
          <div className="p-3 bg-[#151D2E] border border-[#263247] rounded space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#F8FAFC]">{statusMsg}</span>
              <span className="font-mono text-[#818CF8]">{uploadProgress}%</span>
            </div>
            <div className="w-full h-1.5 bg-[#0B0F19] rounded overflow-hidden">
              <div
                className="h-full bg-[#6366F1] transition-all"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {parsedFiles.length > 0 && (
          <div className="p-3 bg-[#22C55E]/10 border border-[#22C55E]/30 rounded text-xs flex items-center gap-2 text-[#22C55E]">
            <CheckCircle2 className="w-4 h-4" />
            <span>Parsed {parsedFiles.length} file(s) successfully.</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#6366F1] hover:bg-[#5558E6] text-white rounded disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            {submitting ? "Investigating..." : "Upload Logs & Start Investigation"}
          </button>
        </div>
      </form>
    </div>
  );
}
