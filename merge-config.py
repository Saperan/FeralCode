#!/usr/bin/env python3
"""Merge new agents and plugins from opencode.example.jsonc into a live opencode.jsonc.

JSONC in, JSONC out: comments and trailing commas are stripped only for parsing.
The merge itself splices raw text blocks from the example into the target, so
user comments and formatting survive. A .bak backup is written before any edit,
and the merged file is re-parsed; on failure the backup is restored.
"""
import json, shutil, sys
from pathlib import Path


def strip_comments(text):
    out = []
    i, n = 0, len(text)
    in_str = False
    esc = False
    while i < n:
        c = text[i]
        if in_str:
            out.append(c)
            if esc:
                esc = False
            elif c == chr(92):
                esc = True
            elif c == chr(34):
                in_str = False
            i += 1
            continue
        if c == chr(34):
            in_str = True
            out.append(c)
            i += 1
            continue
        if c == "/" and i + 1 < n and text[i + 1] == "/":
            while i < n and text[i] != chr(10):
                i += 1
            continue
        if c == "/" and i + 1 < n and text[i + 1] == "*":
            i += 2
            while i + 1 < n and not (text[i] == "*" and text[i + 1] == "/"):
                i += 1
            i += 2
            continue
        out.append(c)
        i += 1
    return "".join(out)


def strip_trailing_commas(text):
    out = []
    i, n = 0, len(text)
    in_str = False
    esc = False
    while i < n:
        c = text[i]
        if in_str:
            out.append(c)
            if esc:
                esc = False
            elif c == chr(92):
                esc = True
            elif c == chr(34):
                in_str = False
            i += 1
            continue
        if c == chr(34):
            in_str = True
            out.append(c)
            i += 1
            continue
        if c == ",":
            j = i + 1
            while j < n and text[j] in (chr(32), chr(10), chr(9), chr(13)):
                j += 1
            if j < n and text[j] in (chr(125), chr(93)):
                i += 1
                continue
        out.append(c)
        i += 1
    return "".join(out)


def clean(text):
    return strip_trailing_commas(strip_comments(text))


def match_bracket(text, start, open_ch, close_ch):
    depth = 0
    in_str = False
    esc = False
    for i in range(start, len(text)):
        c = text[i]
        if in_str:
            if esc:
                esc = False
            elif c == chr(92):
                esc = True
            elif c == chr(34):
                in_str = False
            continue
        if c == chr(34):
            in_str = True
        elif c == open_ch:
            depth += 1
        elif c == close_ch:
            depth -= 1
            if depth == 0:
                return i
    raise ValueError("unbalanced brackets")


def container_span(text, key, open_ch, close_ch):
    needle = chr(34) + key + chr(34)
    idx = text.find(needle)
    if idx < 0:
        return None
    start = text.find(open_ch, idx)
    if start < 0:
        return None
    return start, match_bracket(text, start, open_ch, close_ch)


def find_entry(src, key, container_key):
    span = container_span(src, container_key, "{", "}")
    if not span:
        return None
    lo, hi = span
    needle = chr(34) + key + chr(34)
    idx = src.find(needle, lo, hi)
    if idx < 0:
        return None
    start = src.find("{", idx)
    if start < 0 or start > hi:
        return None
    return src[idx: match_bracket(src, start, "{", "}") + 1]


def plugin_block(src, pkg):
    needle = chr(34) + "package" + chr(34) + ": " + chr(34) + pkg + chr(34)
    idx = src.find(needle)
    if idx < 0:
        return None
    start = src.rfind("{", 0, idx)
    if start < 0:
        return None
    return src[start: match_bracket(src, start, "{", "}") + 1]


def plugin_name(entry):
    if isinstance(entry, dict):
        pkg = entry.get("package")
        return pkg.rstrip("/").split("/")[-1] if pkg else None
    if isinstance(entry, str) and entry:
        return entry.rstrip("/").split("/")[-1]
    return None


def insert(target, key, open_ch, close_ch, blocks):
    if not blocks:
        return target
    span = container_span(target, key, open_ch, close_ch)
    if not span:
        print("merge-config: no " + key + " container in target, skipping", file=sys.stderr)
        return target
    start, end = span
    inner = target[start + 1: end]
    sep = "," if inner.strip() and not inner.rstrip().endswith(",") else ""
    joined = ("," + chr(10)).join(blocks)
    return target[:end] + sep + joined + chr(10) + target[end:]


def main():
    if len(sys.argv) != 3:
        return 2
    src_txt = Path(sys.argv[1]).read_text()
    target = Path(sys.argv[2])
    tgt_txt = target.read_text()
    src = json.loads(clean(src_txt))
    dst = json.loads(clean(tgt_txt))

    missing_agents = [k for k in src.get("agents", {}) if k not in dst.get("agents", {})]
    agent_blocks = [b for k in missing_agents if (b := find_entry(src_txt, k, "agents"))]

    have = {name for entry in dst.get("plugins", []) if (name := plugin_name(entry))}
    plugin_blocks = []
    for entry in src.get("plugins", []):
        pkg = entry.get("package") if isinstance(entry, dict) else entry if isinstance(entry, str) else None
        if pkg and pkg.rstrip("/").split("/")[-1] not in have:
            block = plugin_block(src_txt, pkg) if isinstance(entry, dict) else chr(34) + pkg + chr(34)
            if block:
                plugin_blocks.append(block)

    tag = "merge-config: up to date"
    if not agent_blocks and not plugin_blocks:
        print(tag)
        return 0

    bak = Path(str(target) + ".bak")
    shutil.copy2(target, bak)
    merged = insert(tgt_txt, "agents", "{", "}", agent_blocks)
    merged = insert(merged, "plugins", "[", "]", plugin_blocks)
    target.write_text(merged)
    try:
        json.loads(clean(target.read_text()))
    except Exception as exc:
        shutil.copy2(bak, target)
        print(tag + " failed: " + str(exc), file=sys.stderr)
        print("restored backup " + bak.name, file=sys.stderr)
        return 1
    print("merge-config: added " + str(len(agent_blocks)) + " agents, " + str(len(plugin_blocks)) + " plugins (" + bak.name + ")")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
