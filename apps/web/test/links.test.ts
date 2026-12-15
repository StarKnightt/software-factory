/**
 * Links from outside the factory (a forge's `html_url`, an agent's artifact manifest) render as
 * links only when they are http(s); a `javascript:` or `data:` URL renders as plain text (#124).
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RunPhaseNote } from "../src/components/agent/RunPhase.tsx";
import { safeHref } from "../src/model/links.ts";
import type { RunPhase } from "../src/model/phase.ts";
import { EvidenceLinks } from "../src/screens/run/GatesTab.tsx";
import { NOW } from "./helpers.ts";

const html = (el: ReturnType<typeof createElement>) => renderToStaticMarkup(el);
const HASH = `sha256:${"a".repeat(64)}`;

describe("safeHref", () => {
  it("keeps http and https links", () => {
    expect(safeHref("https://github.com/acme/web/pull/7")).toBe(
      "https://github.com/acme/web/pull/7",
    );
    expect(safeHref("http://forge.internal/acme/web/pull/7")).toBe(
      "http://forge.internal/acme/web/pull/7",
    );
  });

  it("refuses script, data and other schemes, credentials, relative paths and junk", () => {
    for (const url of [
      "javascript:alert(document.cookie)",
      "JavaScript:alert(1)",
      " javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "vbscript:msgbox(1)",
      "file:///etc/passwd",
      "https://user:pass@github.com/acme/web",
      "/runs/r_1",
      "not a url",
      "",
      undefined,
    ])
      expect(safeHref(url)).toBeUndefined();
  });
});

describe("external links in the run screens", () => {
  it("renders an evidence link with a script URL as plain text", () => {
    const out = html(
      createElement(EvidenceLinks, {
        label: "Evidence",
        links: [
          { hash: HASH, kind: "report", label: "Report", url: "javascript:alert(1)" },
          { hash: HASH, kind: "log", label: "Log", url: "https://ci.example.test/log/1" },
        ],
      }),
    );
    expect(out).not.toContain("javascript:");
    expect(out).toContain("<span>Report</span>");
    expect(out).toContain('href="https://ci.example.test/log/1"');
  });

  it("renders a phase link with a data URL as its label only", () => {
    const phase: RunPhase = {
      kind: "rolling_back",
      label: "rolling back",
      s: "running",
      headline: "Reverting the change.",
      link: { label: "The revert pull request", url: "data:text/html,<script>alert(1)</script>" },
    };
    const out = html(createElement(RunPhaseNote, { phase, now: NOW }));
    expect(out).not.toContain("data:text/html");
    expect(out).not.toContain("<a ");
    expect(out).toContain("The revert pull request");
  });
});
