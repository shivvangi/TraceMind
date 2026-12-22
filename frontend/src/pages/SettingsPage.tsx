import React, { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { fetchSettings } from "../services/api";
import type { PublicSettings } from "../types";

export function SettingsPage() {
  const [settings, setSettings] = useState<PublicSettings | null>(null);

  useEffect(() => {
    fetchSettings().then(setSettings).catch(() => {});
  }, []);

  return (
    <div className="p-5 max-w-3xl mx-auto space-y-5">
      <div className="border-b border-[#263247] pb-4">
        <h1 className="text-lg font-semibold tracking-tight">Settings</h1>
        <p className="text-xs text-[#94A3B8] mt-0.5">
          Backend AI provider, upload guardrails, and security posture. API keys remain exclusively on the backend.
        </p>
      </div>

      <div className="bg-[#111827] border border-[#263247] rounded divide-y divide-[#263247] text-xs">
        <div className="p-4 flex items-center justify-between">
          <div>
            <div className="font-medium text-[#F8FAFC]">AI Provider</div>
            <div className="text-[#94A3B8] mt-0.5">Configured via backend AI_PROVIDER env var</div>
          </div>
          <span className="font-mono px-2 py-1 bg-[#151D2E] border border-[#263247] rounded">
            {settings?.ai_provider || "—"}
          </span>
        </div>

        <div className="p-4 flex items-center justify-between">
          <div>
            <div className="font-medium text-[#F8FAFC]">Gemini Model</div>
            <div className="text-[#94A3B8] mt-0.5">
              {settings?.gemini_configured
                ? "GEMINI_API_KEY is configured on backend"
                : "GEMINI_API_KEY not set (using deterministic analyzer fallback)"}
            </div>
          </div>
          <span className="font-mono px-2 py-1 bg-[#151D2E] border border-[#263247] rounded">
            {settings?.gemini_model || "—"}
          </span>
        </div>

        <div className="p-4 flex items-center justify-between">
          <div>
            <div className="font-medium text-[#F8FAFC]">Upload Limits</div>
            <div className="text-[#94A3B8] mt-0.5">
              Allowed: {settings?.allowed_extensions.join(", ") || ".log, .txt, .jsonl, .json"}
            </div>
          </div>
          <span className="font-mono px-2 py-1 bg-[#151D2E] border border-[#263247] rounded">
            {settings ? `${settings.max_upload_size_mb} MB / ${settings.max_files_per_incident} files` : "—"}
          </span>
        </div>

        <div className="p-4 flex items-start gap-2.5 bg-[#151D2E]/40">
          <ShieldCheck className="w-4 h-4 text-[#22C55E] mt-0.5 shrink-0" />
          <div className="text-[#94A3B8] leading-relaxed">
            TraceMind redacts Bearer tokens, JWTs, API keys, passwords, and DB credentials before sending log excerpts to external LLM APIs, and validates all cited event IDs against PostgreSQL/SQLite before rendering.
          </div>
        </div>
      </div>
    </div>
  );
}
