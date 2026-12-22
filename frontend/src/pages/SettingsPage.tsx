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
    <div className="px-4 lg:px-8 py-6 max-w-3xl mx-auto space-y-5">
      <div className="border-b border-[#E2E8F0] pb-4">
        <h1 className="text-lg font-semibold tracking-tight text-[#0F172A]">Settings</h1>
        <p className="text-xs text-[#64748B] mt-0.5">
          Backend AI provider, upload guardrails, and security posture. API keys remain exclusively on the backend.
        </p>
      </div>

      <div className="tm-card rounded-xl divide-y divide-[#F1F5F9] text-xs overflow-hidden">
        <div className="p-4 flex items-center justify-between">
          <div>
            <div className="font-medium text-[#0F172A]">AI Provider</div>
            <div className="text-[#64748B] mt-0.5">Configured via backend AI_PROVIDER env var</div>
          </div>
          <span className="font-mono px-2.5 py-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded text-[#0F172A]">
            {settings?.ai_provider || "—"}
          </span>
        </div>

        <div className="p-4 flex items-center justify-between">
          <div>
            <div className="font-medium text-[#0F172A]">Gemini Model</div>
            <div className="text-[#64748B] mt-0.5">
              {settings?.gemini_configured
                ? "GEMINI_API_KEY is configured on backend"
                : "GEMINI_API_KEY not set (using deterministic analyzer fallback)"}
            </div>
          </div>
          <span className="font-mono px-2.5 py-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded text-[#0F172A]">
            {settings?.gemini_model || "—"}
          </span>
        </div>

        <div className="p-4 flex items-center justify-between">
          <div>
            <div className="font-medium text-[#0F172A]">Upload Limits</div>
            <div className="text-[#64748B] mt-0.5">
              Allowed: {settings?.allowed_extensions.join(", ") || ".log, .txt, .jsonl, .json"}
            </div>
          </div>
          <span className="font-mono px-2.5 py-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded text-[#0F172A]">
            {settings ? `${settings.max_upload_size_mb} MB / ${settings.max_files_per_incident} files` : "—"}
          </span>
        </div>

        <div className="p-4 flex items-start gap-2.5 bg-[#F0FDF4]/60">
          <ShieldCheck className="w-4 h-4 text-[#16A34A] mt-0.5 shrink-0" />
          <div className="text-[#475569] leading-relaxed">
            TraceMind redacts Bearer tokens, JWTs, API keys, passwords, and DB credentials before sending log excerpts to external LLM APIs, and validates all cited event IDs against PostgreSQL/SQLite before rendering.
          </div>
        </div>
      </div>
    </div>
  );
}
