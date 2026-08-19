"use client";

import { useCallback, useRef, useState } from "react";
import Papa from "papaparse";

interface Lead {
  email: string;
  name?: string;
}

interface CSVUploadProps {
  onLeadsLoaded: (leads: Lead[]) => void;
  leadsCount: number;
}

export function CSVUpload({ onLeadsLoaded, leadsCount }: CSVUploadProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const processFile = useCallback(
    (file: File) => {
      setError(null);

      if (!file.name.endsWith(".csv")) {
        setError("Please upload a .csv file");
        return;
      }

      Papa.parse<Record<string, string>>(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          const leads: Lead[] = [];
          const errors: string[] = [];

          results.data.forEach((row, i) => {
            // Flexible column names: email/Email/EMAIL, name/Name/NAME
            const emailKey = Object.keys(row).find((k) => k.toLowerCase() === "email");
            const nameKey = Object.keys(row).find((k) => k.toLowerCase() === "name");

            const email = emailKey ? row[emailKey]?.trim() : undefined;
            const name = nameKey ? row[nameKey]?.trim() : undefined;

            if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
              errors.push(`Row ${i + 2}: invalid or missing email`);
              return;
            }

            leads.push({ email, name: name || undefined });
          });

          if (errors.length > 0 && leads.length === 0) {
            setError(`All rows invalid:\n${errors.slice(0, 3).join("\n")}`);
            return;
          }

          if (errors.length > 0) {
            setError(`${errors.length} rows skipped. Loaded ${leads.length} valid leads.`);
          }

          onLeadsLoaded(leads);
        },
        error: (err) => setError(`CSV parse error: ${err.message}`),
      });
    },
    [onLeadsLoaded]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) processFile(file);
    },
    [processFile]
  );

  return (
    <div>
      {/* Drop zone */}
      <div
        id="csv-dropzone"
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileRef.current?.click()}
        style={{
          border: `2px dashed ${dragging ? "var(--accent)" : "var(--border)"}`,
          borderRadius: "12px",
          padding: "28px",
          textAlign: "center",
          cursor: "pointer",
          background: dragging ? "var(--accent-glow)" : "transparent",
          transition: "all 0.2s ease",
        }}
      >
        <div style={{ fontSize: "28px", marginBottom: "8px" }}>📎</div>
        {leadsCount > 0 ? (
          <div>
            <p style={{ color: "#4ade80", fontWeight: 600, fontSize: "14px" }}>
              ✓ {leadsCount} leads loaded
            </p>
            <p style={{ color: "var(--text-muted)", fontSize: "12px", marginTop: "4px" }}>
              Click or drop to replace
            </p>
          </div>
        ) : (
          <div>
            <p style={{ color: "var(--text-secondary)", fontSize: "14px", fontWeight: 500 }}>
              Drop CSV file here or click to upload
            </p>
            <p style={{ color: "var(--text-muted)", fontSize: "12px", marginTop: "4px" }}>
              Required column: <code style={{ color: "var(--accent-light)" }}>email</code> · Optional: <code style={{ color: "var(--accent-light)" }}>name</code>
            </p>
          </div>
        )}
      </div>

      <input
        ref={fileRef}
        type="file"
        accept=".csv"
        style={{ display: "none" }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) processFile(file);
          e.target.value = ""; // reset so same file can be re-picked
        }}
      />

      {error && (
        <div
          style={{
            marginTop: "8px",
            padding: "8px 12px",
            background: "rgba(244,63,94,0.1)",
            border: "1px solid rgba(244,63,94,0.3)",
            borderRadius: "8px",
            fontSize: "12px",
            color: "#fb7185",
            whiteSpace: "pre-line",
          }}
        >
          {error}
        </div>
      )}

      {/* CSV format hint */}
      <div style={{ marginTop: "12px" }}>
        <p style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "4px" }}>Example CSV format:</p>
        <pre style={{ fontSize: "11px", color: "var(--text-muted)", background: "var(--bg-secondary)", padding: "8px 12px", borderRadius: "6px", overflowX: "auto" }}>
{`email,name
alice@example.com,Alice Smith
bob@example.com,Bob Jones`}
        </pre>
      </div>
    </div>
  );
}
