#!/usr/bin/env python3
"""Parse 6 complete CET-6 mock papers from yati6_layout.txt + audio cues."""
from __future__ import annotations

import json
import pathlib
import re

MOCK_RESEARCH_DIR = pathlib.Path(
    "/Users/xieluo/.gemini/antigravity/brain/188fdbfc-b6ac-4be4-b098-acfe763404ea/scratch/cet6-mock-research"
)
YATI_LAYOUT_PATH = MOCK_RESEARCH_DIR / "yati6_layout.txt"
SILENCES_PATH = MOCK_RESEARCH_DIR / "mock_silences.json"


def norm_spaces(s: str) -> str:
    s = s.replace("\x0c", "\n")
    s = re.sub(r"(?m)^\s*·\s*\d+\s*·\s*$", "", s)
    s = re.sub(r"([’'])\s+(s|t|re|ve|ll|d|m)\b", r"\1\2", s)
    s = re.sub(r"\s+([,.;:?!])", r"\1", s)
    s = re.sub(r"\(\s+", "(", s)
    s = re.sub(r"\s+\)", ")", s)
    s = re.sub(r"“\s+", "“", s)
    s = re.sub(r"\s+”", "”", s)
    s = s.replace("\ue1ba", "...").replace("􀆺", "...")
    return s


def collapse_lines(s: str) -> str:
    s = norm_spaces(s)
    lines = [ln.strip() for ln in s.splitlines() if ln.strip()]
    out = " ".join(lines)
    out = re.sub(r"\s{2,}", " ", out)
    out = re.sub(r"\s+([,.;:?!])", r"\1", out)
    out = re.sub(r"([’'])\s+(s|t|re|ve|ll|d|m)\b", r"\1\2", out)
    return out.strip()


def collapse_cn_paragraphs(s: str) -> str:
    s = norm_spaces(s)
    paras: list[str] = []
    buf: list[str] = []
    for raw in s.splitlines():
        if not raw.strip():
            continue
        if re.match(r"^\s{3,}\S", raw) and buf:
            paras.append("".join(buf))
            buf = [raw.strip()]
        else:
            buf.append(raw.strip())
    if buf:
        paras.append("".join(buf))
    cleaned = []
    for p in paras:
        p = re.sub(
            r"([\u4e00-\u9fff，。！？；：、“”‘’（）])\s+([\u4e00-\u9fff，。！？；：、“”‘’（）])",
            r"\1\2",
            p,
        )
        p = re.sub(
            r"([\u4e00-\u9fff，。！？；：、“”‘’（）])\s+([\u4e00-\u9fff，。！？；：、“”‘’（）])",
            r"\1\2",
            p,
        )
        cleaned.append(p.strip())
    return "\n\n".join(cleaned)


def collapse_en_paragraphs(s: str) -> str:
    s = norm_spaces(s)
    paras: list[str] = []
    buf: list[str] = []
    for raw in s.splitlines():
        if not raw.strip():
            continue
        if re.match(r"^\s{3,}[A-Z“\"']", raw) and buf:
            paras.append(collapse_lines("\n".join(buf)))
            buf = [raw.strip()]
        else:
            buf.append(raw.strip())
    if buf:
        paras.append(collapse_lines("\n".join(buf)))
    return "\n\n".join(p for p in paras if p)


def parse_options_block(block: str) -> list[dict[str, str]]:
    """Parse single-column or two-column A) B) C) D) options cleanly."""
    block = norm_spaces(block)
    opts: dict[str, str] = {}
    last_key: str | None = None
    for raw in block.splitlines():
        line = raw.strip()
        if not line:
            continue
        parts = re.split(r"\s+(?=[A-D]\s*\)\s*\S)", line)
        if len(parts) >= 2:
            for part in parts:
                m = re.match(r"^([A-D])\s*\)\s*(.*)$", part.strip())
                if m:
                    opts[m.group(1)] = collapse_lines(m.group(2))
                    last_key = m.group(1)
            continue
        m = re.match(r"^([A-D])\s*\)\s*(.*)$", line)
        if m:
            last_key = m.group(1)
            opts[last_key] = collapse_lines(m.group(2))
        elif last_key:
            opts[last_key] = collapse_lines(opts[last_key] + " " + line)
    return [{"k": k, "text": opts[k]} for k in ["A", "B", "C", "D"] if k in opts]


def parse_answer_table(ans_head: str) -> dict[int, str]:
    parsed: dict[int, str] = {}
    nums = re.findall(r"(?m)^\s*题号\s+(.*)$", ans_head)
    anss = re.findall(r"(?m)^\s*答案\s+(.*)$", ans_head)
    for nrow, arow in zip(nums, anss):
        ns = re.findall(r"\d+", nrow)
        ans = re.findall(r"[A-O]", arow)
        for n, a in zip(ns, ans):
            parsed[int(n)] = a
    return parsed


def estimate_mock_cues(mock_key: str, silence_data: dict) -> tuple[float, list[dict]]:
    entry = silence_data.get(mock_key, {})
    dur = float(entry.get("durationSec") or 1560.0)
    silences = entry.get("silences") or []
    long_pauses = [s for s in silences if s["dur"] >= 7.0]
    group_defs = [
        (1, 1, 4),
        (2, 5, 8),
        (3, 9, 11),
        (4, 12, 15),
        (5, 16, 18),
        (6, 19, 21),
        (7, 22, 25),
    ]
    cues: list[dict] = []
    if len(long_pauses) >= 22:
        g1_start = 32.0
        for gno, qfrom, qto in group_defs:
            if gno == 1:
                st = g1_start
            else:
                prev_q_idx = qfrom - 2
                st = (
                    long_pauses[prev_q_idx]["end"]
                    if prev_q_idx < len(long_pauses)
                    else dur * (qfrom - 1) / 26.0
                )
            cues.append(
                {
                    "number": gno,
                    "from": qfrom,
                    "to": qto,
                    "start": round(max(0.0, min(st, dur - 5.0)), 2),
                    "estimated": gno == 1,
                }
            )
    else:
        ratios = [0.02, 0.14, 0.27, 0.39, 0.52, 0.67, 0.81]
        for (gno, qfrom, qto), r in zip(group_defs, ratios):
            cues.append(
                {
                    "number": gno,
                    "from": qfrom,
                    "to": qto,
                    "start": round(dur * r, 2),
                    "estimated": True,
                }
            )
    return dur, cues


def parse_listening_q_block(part2_q: str) -> dict[int, list[dict[str, str]]]:
    part2_q = norm_spaces(part2_q)
    lines = []
    for raw in part2_q.splitlines():
        st = raw.strip()
        if not st:
            continue
        if re.match(
            r"^(?:Part\s+Ⅱ|Listening Comprehension|Section\s+[ABC]|Directions:|Questions\s+\d+\s+to\s+\d+|\(\s*30\s*minutes\s*\))",
            st,
        ):
            continue
        if (
            st.startswith("In this section")
            or st.startswith("you will hear")
            or st.startswith("After you hear")
            or st.startswith("D) . Then mark")
            or st.startswith("mark the corresponding")
            or st.startswith("on Answer Sheet")
            or st.startswith("Both the ")
            or st.startswith("The recording")
        ):
            continue
        lines.append(raw)
    cleaned = "\n".join(lines)
    matches = list(re.finditer(r"(?m)^\s*(\d{1,2})\s*\.\s*(?=A\s*\))", cleaned))
    q_opts: dict[int, list[dict[str, str]]] = {}
    for i, m in enumerate(matches):
        qno = int(m.group(1))
        start = m.end()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(cleaned)
        block = cleaned[start:end]
        q_opts[qno] = parse_options_block(block)
    return q_opts


def parse_listening_answers_and_scripts(part2_a: str) -> tuple[list[dict], dict[int, dict]]:
    part2_a = norm_spaces(part2_a)
    group_specs = [
        ("g1", 1, "A", "Conversation One", "Long Conversation · Q1–4", 1, 4),
        ("g2", 2, "A", "Conversation Two", "Long Conversation · Q5–8", 5, 8),
        ("g3", 3, "B", "Passage One", "Passage · Q9–11", 9, 11),
        ("g4", 4, "B", "Passage Two", "Passage · Q12–15", 12, 15),
        ("g5", 5, "C", "Recording One", "Recording / Lecture · Q16–18", 16, 18),
        ("g6", 6, "C", "Recording Two", "Recording / Lecture · Q19–21", 19, 21),
        ("g7", 7, "C", "Recording Three", "Recording / Lecture · Q22–25", 22, 25),
    ]
    positions = []
    for spec in group_specs:
        m = re.search(rf"(?m)^\s*{re.escape(spec[3])}\s*$", part2_a)
        assert m, f"Missing listening script header: {spec[3]}"
        positions.append((m.start(), m.end(), spec))

    groups_out: list[dict] = []
    q_meta: dict[int, dict] = {}
    for qm in re.finditer(
        r"(?m)^\s*(\d{1,2})\s*\.\s*([A-Z][\s\S]{8,280}?)\n\s*\[\s*答案\s*\]",
        part2_a,
    ):
        qno = int(qm.group(1))
        if 1 <= qno <= 25 and qno not in q_meta:
            q_meta[qno] = {"stem": collapse_lines(qm.group(2)), "explanation": ""}

    for idx, (_, body_start, spec) in enumerate(positions):
        body_end = positions[idx + 1][0] if idx + 1 < len(positions) else len(part2_a)
        seg = part2_a[body_start:body_end]
        m_q = re.search(r"(?m)^\s*Questions?\s+\d+\s+to\s+\d+", seg)
        m_first_num = re.search(r"(?m)^\s*\d{1,2}\s*\.\s*[A-Z][^\n]+", seg)
        m_cn = re.search(r"【\s*参考译文\s*】", seg)

        script_end = len(seg)
        for cand in [m_q, m_first_num, m_cn]:
            if cand and cand.start() < script_end:
                script_end = cand.start()
        en_raw = seg[:script_end]
        cn_raw = seg[m_cn.end() :] if m_cn else ""
        cn_raw = re.sub(r"(?m)^\s*Section\s+[BC]\s*$", "", cn_raw).strip()

        lines_out: list[dict] = []
        if spec[2] == "A":
            en_turns = re.split(r"(?m)^(?=\s*[MW]\s*:)", en_raw)
            en_list = []
            for t in en_turns:
                t = t.strip()
                m_sp = re.match(r"^([MW])\s*:\s*([\s\S]+)$", t)
                if m_sp:
                    en_list.append((m_sp.group(1), collapse_lines(m_sp.group(2))))
            cn_turns = re.split(r"(?m)^(?=\s*[男女]\s*[:：])", cn_raw)
            cn_list = []
            for t in cn_turns:
                t = t.strip()
                m_sp = re.match(r"^([男女])\s*[:：]\s*([\s\S]+)$", t)
                if m_sp:
                    cn_list.append(
                        collapse_cn_paragraphs(m_sp.group(2)).replace("\n\n", " ")
                    )
            for ti, (sp, en_t) in enumerate(en_list):
                lines_out.append(
                    {
                        "speaker": sp,
                        "en": en_t,
                        "cn": cn_list[ti] if ti < len(cn_list) else "",
                    }
                )
        else:
            en_paras = [p for p in collapse_en_paragraphs(en_raw).split("\n\n") if p]
            cn_paras = [p for p in collapse_cn_paragraphs(cn_raw).split("\n\n") if p]
            for pi, ep in enumerate(en_paras):
                lines_out.append(
                    {
                        "speaker": "",
                        "en": ep,
                        "cn": cn_paras[pi] if pi < len(cn_paras) else "",
                    }
                )
            if len(cn_paras) > len(en_paras) and lines_out:
                extra = " ".join(cn_paras[len(en_paras) :])
                lines_out[-1]["cn"] = (lines_out[-1]["cn"] + " " + extra).strip()

        groups_out.append(
            {
                "key": spec[0],
                "number": spec[1],
                "section": spec[2],
                "label": spec[4],
                "from": spec[5],
                "to": spec[6],
                "lines": lines_out,
            }
        )
    return groups_out, q_meta


def parse_cloze_section(
    sec_a_q: str, sec_a_a: str, ans_table: dict[int, str], vocab_by_word: dict
) -> dict:
    sec_a_q = norm_spaces(sec_a_q)
    m_dir = re.search(r"more than once\.", sec_a_q)
    body = sec_a_q[m_dir.end() :] if m_dir else sec_a_q
    m_bank = re.search(r"(?m)^\s*A\s*\)\s*[a-zA-Z]", body)
    assert m_bank, "Missing cloze word bank A)"
    passage_raw = body[: m_bank.start()]
    bank_raw = body[m_bank.start() :]

    passage = collapse_en_paragraphs(passage_raw)
    for qn in range(26, 36):
        passage = re.sub(rf"(?<!\d)\s*{qn}\s*(?!\d)", " ___ ", passage, count=1)
    passage = re.sub(r"\s{2,}", " ", passage)
    passage = re.sub(r"\s+([,.;:?!])", r"\1", passage)
    passage = re.sub(r"\n ", "\n", passage)
    assert passage.count("___") == 10, f"Expected 10 cloze blanks, got {passage.count('___')}"

    bank_map: dict[str, str] = {}
    for m in re.finditer(r"([A-O])\s*\)\s*([a-zA-Z-]+)", bank_raw):
        bank_map[m.group(1)] = m.group(2).strip()
    assert len(bank_map) == 15, f"Expected 15 cloze bank words, got {len(bank_map)}: {bank_map}"

    sec_a_a = norm_spaces(sec_a_a)
    zh_passage = ""
    m_tr = re.search(r"【\s*参考译文\s*】([\s\S]*?)(?:【\s*答案精析\s*】|$)", sec_a_a)
    if m_tr:
        zh_passage = collapse_cn_paragraphs(m_tr.group(1))

    m_26 = re.search(r"(?m)^\s*26\s*\.\s*\[\s*答案\s*\]", sec_a_a)
    bank_gloss_block = sec_a_a[
        m_tr.end() if m_tr else 0 : m_26.start() if m_26 else len(sec_a_a)
    ]
    parsed_gloss: dict[str, str] = {}
    for m in re.finditer(r"([A-O])\s*\)\s*[a-zA-Z-]+\s+([^;；\n]+)", bank_gloss_block):
        parsed_gloss[m.group(1)] = re.sub(r"\s+", "", m.group(2)).strip()

    bank_items = []
    meaning_map = {}
    for key in [chr(ord("A") + i) for i in range(15)]:
        w = bank_map[key]
        ve = vocab_by_word.get(w.lower())
        m_txt = parsed_gloss.get(key) or (ve["meaning"] if ve else "")
        item: dict[str, str] = {"key": key, "word": w}
        if ve and ve.get("phonetic"):
            item["phonetic"] = ve["phonetic"]
        if ve and ve.get("pos"):
            item["pos"] = ve["pos"]
        if m_txt:
            item["meaning"] = m_txt
            meaning_map[w] = m_txt
        bank_items.append(item)

    analyses = []
    ans_body = sec_a_a[m_26.start() :] if m_26 else sec_a_a
    q_hits = list(re.finditer(r"(?m)^\s*(\d{2})\s*\.\s*\[\s*答案\s*\]", ans_body))
    exp_by_q: dict[int, str] = {}
    for i, qm in enumerate(q_hits):
        qn = int(qm.group(1))
        end = q_hits[i + 1].start() if i + 1 < len(q_hits) else len(ans_body)
        chunk = ans_body[qm.end() : end]
        m_ex = re.search(r"【\s*精析\s*】([\s\S]*)$", chunk)
        exp_by_q[qn] = (
            collapse_cn_paragraphs(m_ex.group(1)) if m_ex else collapse_cn_paragraphs(chunk)
        )

    answers = []
    answer_keys = []
    for qn in range(26, 36):
        k = ans_table[qn]
        w = bank_map[k]
        answer_keys.append(k)
        answers.append(w)
        analyses.append(
            {
                "qNo": qn,
                "answer": f"{k}. {w}",
                "explanation": exp_by_q.get(qn, ""),
            }
        )

    return {
        "text": passage,
        "zhPassage": zh_passage,
        "answers": answers,
        "answerKeys": answer_keys,
        "bank": bank_items,
        "meaning": meaning_map,
        "analyses": analyses,
    }


def parse_matching_section(
    sec_b_q: str, sec_b_a: str, ans_table: dict[int, str]
) -> dict:
    sec_b_q = norm_spaces(sec_b_q)
    m_dir = re.search(r"Answer Sheet 2\.", sec_b_q)
    body = sec_b_q[m_dir.end() :].strip() if m_dir else sec_b_q
    m_a = re.search(r"(?m)^\s*A\s*\)\s*", body)
    assert m_a, "Missing Matching paragraph A)"
    title = collapse_lines(body[: m_a.start()])
    rest = body[m_a.start() :]
    m_36 = re.search(r"(?m)^\s*36\s*\.\s*", rest)
    assert m_36, "Missing Matching statement 36."
    paras_raw = rest[: m_36.start()]
    stmts_raw = rest[m_36.start() :]

    p_matches = list(re.finditer(r"(?m)^\s*([A-Z])\s*\)\s*", paras_raw))
    paragraphs = []
    for i, pm in enumerate(p_matches):
        end = p_matches[i + 1].start() if i + 1 < len(p_matches) else len(paras_raw)
        paragraphs.append(
            {
                "label": pm.group(1),
                "text": collapse_lines(paras_raw[pm.end() : end]),
            }
        )
    assert len(paragraphs) >= 10, f"Too few matching paragraphs: {len(paragraphs)}"

    s_matches = list(re.finditer(r"(?m)^\s*(\d{2})\s*\.\s*", stmts_raw))
    stems: dict[int, str] = {}
    for i, sm in enumerate(s_matches):
        qn = int(sm.group(1))
        end = s_matches[i + 1].start() if i + 1 < len(s_matches) else len(stmts_raw)
        stems[qn] = collapse_lines(stmts_raw[sm.end() : end])

    sec_b_a = norm_spaces(sec_b_a)
    q_hits = list(re.finditer(r"(?m)^\s*(\d{2})\s*\.\s*\[\s*答案\s*\]", sec_b_a))
    exp_by_q: dict[int, str] = {}
    anchor_by_q: dict[int, str] = {}
    for i, qm in enumerate(q_hits):
        qn = int(qm.group(1))
        end = q_hits[i + 1].start() if i + 1 < len(q_hits) else len(sec_b_a)
        chunk = sec_b_a[qm.end() : end]
        m_loc = re.search(r"【\s*定位\s*】([^\n【]+)", chunk)
        if m_loc:
            anchor_by_q[qn] = (
                collapse_cn_paragraphs(m_loc.group(1)).replace("\n\n", " ")[:120]
            )
        m_ex = re.search(r"【\s*精析\s*】([\s\S]*)$", chunk)
        exp_by_q[qn] = (
            collapse_cn_paragraphs(m_ex.group(1))
            if m_ex
            else collapse_cn_paragraphs(chunk)
        )

    statements = []
    for qn in range(36, 46):
        assert qn in stems, f"Missing matching statement {qn}"
        statements.append(
            {
                "qNo": qn,
                "stem": stems[qn],
                "answer": ans_table[qn],
                "anchor": anchor_by_q.get(qn, ""),
                "explanation": exp_by_q.get(qn, ""),
            }
        )

    return {
        "title": title,
        "paragraphs": paragraphs,
        "statements": statements,
    }


def parse_reading_section(
    sec_c_q: str, sec_c_a: str, ans_table: dict[int, str]
) -> list[dict]:
    sec_c_q = norm_spaces(sec_c_q)
    sec_c_a = norm_spaces(sec_c_a)

    m_p1 = re.search(r"(?m)^\s*Passage\s+One\s*$", sec_c_q)
    m_p2 = re.search(r"(?m)^\s*Passage\s+Two\s*$", sec_c_q)
    assert m_p1 and m_p2, "Missing Passage One / Passage Two in Section C"
    q_blocks = [
        (1, 46, 50, sec_c_q[m_p1.end() : m_p2.start()]),
        (2, 51, 55, sec_c_q[m_p2.end() :]),
    ]

    ma_p1 = re.search(r"(?m)^\s*Passage\s+One\s*$", sec_c_a)
    ma_p2 = re.search(r"(?m)^\s*Passage\s+Two\s*$", sec_c_a)
    a_blocks = {
        1: sec_c_a[ma_p1.end() : ma_p2.start()] if (ma_p1 and ma_p2) else "",
        2: sec_c_a[ma_p2.end() :] if ma_p2 else "",
    }

    out_passages = []
    for order, q_start, q_end, qblk in q_blocks:
        m_intro = re.search(r"based on the following passage\.", qblk)
        body = qblk[m_intro.end() :] if m_intro else qblk
        m_first_q = re.search(rf"(?m)^\s*{q_start}\s*\.\s*", body)
        assert m_first_q, f"Missing reading Q{q_start}"
        passage_text = collapse_en_paragraphs(body[: m_first_q.start()])
        qs_raw = body[m_first_q.start() :]

        ablk = a_blocks[order]
        zh_passage = ""
        m_tr = re.search(
            r"【\s*参考译文\s*】([\s\S]*?)(?:【\s*答案精析\s*】|\n\s*(?:46|51)\s*\.\s*\[|$)",
            ablk,
        )
        if m_tr:
            zh_passage = collapse_cn_paragraphs(m_tr.group(1))

        qa_hits = list(re.finditer(r"(?m)^\s*(\d{2})\s*\.\s*\[\s*答案\s*\]", ablk))
        exp_by_q: dict[int, str] = {}
        for i, qm in enumerate(qa_hits):
            qn = int(qm.group(1))
            end = qa_hits[i + 1].start() if i + 1 < len(qa_hits) else len(ablk)
            chunk = ablk[qm.end() : end]
            loc = ""
            m_loc = re.search(r"【\s*定位\s*】([\s\S]*?)(?:【\s*精析\s*】|$)", chunk)
            if m_loc:
                loc = "【定位】" + collapse_cn_paragraphs(m_loc.group(1)).replace(
                    "\n\n", " "
                )
            m_ex = re.search(r"【\s*精析\s*】([\s\S]*)$", chunk)
            ex = "【精析】" + collapse_cn_paragraphs(m_ex.group(1)) if m_ex else ""
            exp_by_q[qn] = "\n".join(x for x in [loc, ex] if x).strip()

        q_hits = list(re.finditer(r"(?m)^\s*(\d{2})\s*\.\s*", qs_raw))
        questions = []
        for i, qm in enumerate(q_hits):
            qn = int(qm.group(1))
            if not (q_start <= qn <= q_end):
                continue
            end = q_hits[i + 1].start() if i + 1 < len(q_hits) else len(qs_raw)
            chunk = qs_raw[qm.end() : end]
            m_opt = re.search(r"(?m)^\s*A\s*\)\s*", chunk)
            assert m_opt, f"Missing options for Q{qn}"
            stem = collapse_lines(chunk[: m_opt.start()])
            options = parse_options_block(chunk[m_opt.start() :])
            assert len(options) == 4, f"Expected 4 options for Q{qn}, got {len(options)}"
            questions.append(
                {
                    "n": qn,
                    "stem": stem,
                    "options": options,
                    "answer": ans_table[qn],
                    "explanation": exp_by_q.get(qn, ""),
                    "evidenceQuote": None,
                }
            )
        assert (
            len(questions) == 5
        ), f"Expected 5 reading questions for Passage {order}, got {len(questions)}"
        out_passages.append(
            {
                "order": order,
                "text": passage_text,
                "zhPassage": zh_passage,
                "questions": questions,
            }
        )
    return out_passages


def parse_all_mock_papers(vocab_by_word: dict) -> list[dict]:
    txt = YATI_LAYOUT_PATH.read_text(encoding="utf-8")
    silence_data = (
        json.loads(SILENCES_PATH.read_text(encoding="utf-8"))
        if SILENCES_PATH.exists()
        else {}
    )

    split_idx = txt.find("答 案 解 析")
    assert split_idx != -1, "Could not locate 答 案 解 析 divider"
    q_part, a_part = txt[:split_idx], txt[split_idx:]

    papers_q = re.split(
        r"(大学英语六级考试绝密押题试卷\s*\(\s*[一二三四五六]\s*\))", q_part
    )
    papers_a = re.split(
        r"(大学英语六级考试绝密押题试卷\s*\(\s*[一二三四五六]\s*\))", a_part
    )
    assert (
        len(papers_q) == 13 and len(papers_a) == 13
    ), f"Expected 6 mock papers, got Q={len(papers_q)//2}, A={len(papers_a)//2}"

    results = []
    cn_nums = ["一", "二", "三", "四", "五", "六"]
    for idx in range(6):
        set_no = idx + 1
        pk = f"mock-{set_no}"
        q_body = papers_q[2 * idx + 2]
        a_body = papers_a[2 * idx + 2]

        ans_table = parse_answer_table(a_body[:2500])
        assert (
            len(ans_table) == 55
        ), f"Mock {set_no} expected 55 answers, got {len(ans_table)}"

        m_p1 = re.search(r"Part\s*Ⅰ", q_body)
        m_p2 = re.search(r"Part\s*Ⅱ", q_body)
        m_p3 = re.search(r"Part\s*Ⅲ", q_body)
        m_p4 = re.search(r"Part\s*Ⅳ", q_body)
        assert m_p1 and m_p2 and m_p3 and m_p4

        p1_q = q_body[m_p1.start() : m_p2.start()]
        p2_q = q_body[m_p2.start() : m_p3.start()]
        p3_q = q_body[m_p3.start() : m_p4.start()]
        p4_q = q_body[m_p4.start() :]

        ma_p1 = re.search(r"Part\s*Ⅰ", a_body)
        ma_p2 = re.search(r"Part\s*Ⅱ", a_body)
        ma_p3 = re.search(r"Part\s*Ⅲ", a_body)
        ma_p4 = re.search(r"Part\s*Ⅳ", a_body)
        assert ma_p1 and ma_p2 and ma_p3 and ma_p4

        p1_a = a_body[ma_p1.start() : ma_p2.start()]
        p2_a = a_body[ma_p2.start() : ma_p3.start()]
        p3_a = a_body[ma_p3.start() : ma_p4.start()]
        p4_a = a_body[ma_p4.start() :]

        # Part I Writing
        m_wdir = re.search(r"Directions:[\s\S]+", p1_q)
        w_prompt = collapse_lines(m_wdir.group(0) if m_wdir else p1_q)
        m_wessay = re.search(
            r"【\s*高分范文\s*】([\s\S]*?)(?:【\s*参考译文\s*】|$)", p1_a
        )
        w_essay_raw = norm_spaces(m_wessay.group(1) if m_wessay else "")
        w_lines = [ln.strip() for ln in w_essay_raw.splitlines() if ln.strip()]
        w_en_title = (
            w_lines[0]
            if (w_lines and len(w_lines[0]) < 85 and not w_lines[0].endswith("."))
            else f"Mock Test {set_no} Essay"
        )
        w_essay = collapse_en_paragraphs(
            "\n".join(w_lines[1:])
            if (w_lines and w_en_title == w_lines[0])
            else w_essay_raw
        )
        m_wcn = re.search(r"【\s*参考译文\s*】([\s\S]*)$", p1_a)
        w_cn = collapse_cn_paragraphs(m_wcn.group(1) if m_wcn else "")

        # Part II Listening
        l_opts = parse_listening_q_block(p2_q)
        assert (
            len(l_opts) == 25
        ), f"Mock {set_no} listening options got {len(l_opts)}/25"
        l_groups, l_qmeta = parse_listening_answers_and_scripts(p2_a)
        dur_sec, cues = estimate_mock_cues(pk, silence_data)
        cue_by_from = {c["from"]: c["start"] for c in cues}
        for g in l_groups:
            g["startSec"] = cue_by_from.get(g["from"])

        l_questions = []
        for qn in range(1, 26):
            opts = l_opts[qn]
            assert len(opts) == 4, f"Mock {set_no} L Q{qn} got {len(opts)} opts"
            sec = "A" if qn <= 8 else ("B" if qn <= 15 else "C")
            gkey = next(g["key"] for g in l_groups if g["from"] <= qn <= g["to"])
            meta = l_qmeta.get(qn, {})
            l_questions.append(
                {
                    "qNo": qn,
                    "section": sec,
                    "groupKey": gkey,
                    "stem": meta.get("stem", ""),
                    "zhStem": "",
                    "options": opts,
                    "answer": ans_table[qn],
                    "explanation": meta.get("explanation", ""),
                }
            )

        # Part III Section A / B / C
        m_qa = re.search(r"Section\s+A", p3_q)
        m_qb = re.search(r"Section\s+B", p3_q)
        m_qc = re.search(r"Section\s+C", p3_q)
        assert m_qa and m_qb and m_qc
        ma_qa = re.search(r"Section\s+A", p3_a)
        ma_qb = re.search(r"Section\s+B", p3_a)
        ma_qc = re.search(r"Section\s+C", p3_a)
        assert ma_qa and ma_qb and ma_qc

        cloze_data = parse_cloze_section(
            p3_q[m_qa.start() : m_qb.start()],
            p3_a[ma_qa.start() : ma_qb.start()],
            ans_table,
            vocab_by_word,
        )
        matching_data = parse_matching_section(
            p3_q[m_qb.start() : m_qc.start()],
            p3_a[ma_qb.start() : ma_qc.start()],
            ans_table,
        )
        reading_list = parse_reading_section(
            p3_q[m_qc.start() :],
            p3_a[ma_qc.start() :],
            ans_table,
        )

        # Part IV Translation
        m_tdir = re.search(r"Answer Sheet 2\.", p4_q)
        t_cn = collapse_cn_paragraphs(p4_q[m_tdir.end() :] if m_tdir else p4_q)
        m_tref = re.search(
            r"【\s*参考译文\s*】([\s\S]*?)(?:【\s*(?:解析|亮点|词汇|难句)|$)", p4_a
        )
        t_ref = collapse_en_paragraphs(m_tref.group(1) if m_tref else p4_a)
        m_tnotes = re.search(r"(【\s*(?:解析|亮点|词汇|难句)[\s\S]*)$", p4_a)
        t_notes = collapse_cn_paragraphs(m_tnotes.group(1)) if m_tnotes else ""

        results.append(
            {
                "paperKey": pk,
                "setNo": set_no,
                "cnNo": cn_nums[idx],
                "title": f"独立模拟卷 · 第{set_no}套",
                "shortTitle": f"模拟卷 第{set_no}套",
                "audioUrl": f"./audio/cet6_mock_{set_no}.m4a",
                "durationSec": dur_sec,
                "cues": cues,
                "listeningGroups": l_groups,
                "listeningQuestions": l_questions,
                "cloze": cloze_data,
                "matching": matching_data,
                "readings": reading_list,
                "writing": {
                    "enTitle": w_en_title,
                    "prompt": w_prompt,
                    "essay": w_essay,
                    "zhContent": w_cn,
                },
                "translation": {
                    "prompt": t_cn,
                    "referenceTranslation": t_ref,
                    "notes": t_notes,
                },
            }
        )

    return results


if __name__ == "__main__":
    import sys

    mocks = parse_all_mock_papers({})
    for m in mocks:
        sys.stdout.write(
            f"{m['paperKey']} ({m['title']}): "
            f"L={len(m['listeningQuestions'])}Q/{len(m['listeningGroups'])}G, "
            f"C={len(m['cloze']['answers'])}/{len(m['cloze']['bank'])}, "
            f"M={len(m['matching']['paragraphs'])}P/{len(m['matching']['statements'])}S, "
            f"R={[len(r['questions']) for r in m['readings']]}, "
            f"W={len(m['writing']['essay'])}ch, T={len(m['translation']['referenceTranslation'])}ch\n"
        )
