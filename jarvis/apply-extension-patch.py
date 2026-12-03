#!/usr/bin/env python3
"""Apply the Ventuno JARVIS telemetry bridge to both tracked extension variants.

The /extension/ tree is gitignored in this repo, so run this after cloning /
rebuilding the extension. The script is idempotent: re-running it never
duplicates listeners or permissions.

Usage:  python3 jarvis/apply-extension-patch.py [--extension-dir extension]
"""
from __future__ import annotations

import argparse
import json
import pathlib
import shutil

HERE = pathlib.Path(__file__).resolve().parent
VARIANTS = ("pure-YouTube", "with-Insta")
HOSTS = ("http://ventunoq.local:8091/*", "http://192.168.29.204:8091/*")

BLOCK = [
    "  // ---- Ventuno JARVIS telemetry (local, privacy-scrubbed) ----",
    "  chrome.runtime.onMessage.addListener(function (message) {",
    "    if (!message || !message.type) return;",
    "    if (message.type === 'VIDEO_PROGRESS' && message.data) {",
    "      GazeFocusJarvis.youtube(message.data);",
    "    }",
    "    if (message.type === 'SHOW_TOAST' && /doomscroll/i.test(message.message || '')) {",
    "      GazeFocusJarvis.shorts({ source: 'shorts-guard', message: message.message || '' });",
    "    }",
    "  });",
    "  chrome.tabs.onActivated.addListener(function () { GazeFocusJarvis.tabs(); });",
    "  chrome.tabs.onUpdated.addListener(function (id, info) {",
    "    if (info.status === 'complete' || 'url' in info) GazeFocusJarvis.tabs();",
    "  });",
    "",
]


def patch(variant_dir: pathlib.Path) -> str:
    shared = variant_dir / "shared"
    shared.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(HERE / "jarvis-bridge.js", shared / "jarvis-bridge.js")

    mp = variant_dir / "manifest.json"
    m = json.loads(mp.read_text())
    if "tabs" not in m["permissions"]:
        m["permissions"].append("tabs")
    for host in HOSTS:
        if host not in m["host_permissions"]:
            m["host_permissions"].append(host)
    mp.write_text(json.dumps(m, indent=2) + "\n")

    sp = variant_dir / "background" / "service-worker.js"
    s = sp.read_text()
    if "jarvis-bridge.js" in s:
        return "already patched"
    s = s.replace("  chrome.runtime.getURL('shared/auth.js')\n);",
                  "  chrome.runtime.getURL('shared/auth.js'),\n"
                  "  chrome.runtime.getURL('shared/jarvis-bridge.js')\n);", 1)
    s = s.replace("  chrome.alarms.create('token-check', { periodInMinutes: 5 });",
                  "  chrome.alarms.create('token-check', { periodInMinutes: 5 });\n"
                  "  chrome.alarms.create('jarvis-tab-sync', { periodInMinutes: 1 });", 1)
    lines = s.split("\n")
    idx = next(i for i, line in enumerate(lines) if "Notification Polling" in line)
    lines[idx:idx] = BLOCK
    s = "\n".join(lines)
    s = s.replace("    if (alarm.name === 'notification-poll') {\n      pollNotifications();\n    }",
                  "    if (alarm.name === 'notification-poll') {\n      pollNotifications();\n    }\n\n"
                  "    if (alarm.name === 'jarvis-tab-sync') {\n      GazeFocusJarvis.tabs(true);\n    }", 1)
    sp.write_text(s)
    return "patched"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--extension-dir", default="extension")
    args = ap.parse_args()
    root = pathlib.Path(args.extension_dir)
    for variant in VARIANTS:
        d = root / variant
        if not d.is_dir():
            print("skip", variant, "(not found)")
            continue
        print(variant, patch(d))


if __name__ == "__main__":
    main()
