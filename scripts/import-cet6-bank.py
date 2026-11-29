#!/usr/bin/env python3
"""Build structured 2023-2026 CET-6 question bank & vocab datasets for the web app."""
from __future__ import annotations

import json
import pathlib
import re
import sqlite3
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
SCRIPTS_DIR = pathlib.Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from parse_mock_yati6 import parse_all_mock_papers
SCRATCH = pathlib.Path(
    "/Users/xieluo/.gemini/antigravity/brain/188fdbfc-b6ac-4be4-b098-acfe763404ea/scratch/cet6-research"
)
DB_PATH = SCRATCH / "cet6.db"
CUES_PATH = SCRATCH / "cet6ListeningCues.json"
VOCAB_JS_PATH = SCRATCH / "vocab_data.js"
AUDIO_DIR = ROOT / "public" / "audio"

OUT_BANK = ROOT / "src" / "data" / "cet6-bank.json"
OUT_VOCAB = ROOT / "src" / "data" / "cet6-vocab.json"


def clean_text(s: str) -> str:
    if not s:
        return ""
    s = s.replace("\r\n", "\n").strip()
    s = re.sub(r"\n{3,}", "\n\n", s)
    return s


def strip_paper_banner(s: str) -> str:
    s = clean_text(s)
    s = re.sub(r"^真题卷第\d+套\(\d{4}-\d{2}\)\s*•\s*英语六级\s*\n+", "", s)
    return s.strip()


def extract_zh_passage(raw_tr: str) -> str:
    if not raw_tr:
        return ""
    idx = raw_tr.find("\nP1 ")
    if idx == -1:
        idx = raw_tr.find("P1 ")
    body = raw_tr[idx:].strip() if idx != -1 else raw_tr
    m_q = re.search(r"\n(?:46|51)\.\s", body)
    if m_q:
        body = body[: m_q.start()]
    blocks = re.split(r"(?:^|\n)(?=P\d+\s)", body)
    zh_paras = []
    for b in blocks:
        b = b.strip()
        if not b:
            continue
        cn_lines = [
            ln.strip()
            for ln in b.splitlines()
            if re.search(r"[\u4e00-\u9fff]", ln)
            and not re.match(r"^(?:Passage|Part|真题卷|P\d+[–-])", ln.strip())
        ]
        if cn_lines:
            zh_paras.append("".join(cn_lines))
    return "\n\n".join(zh_paras)


def parse_listening_analysis(text: str) -> tuple[str, str, str]:
    text = clean_text(text)
    stem = ""
    zh_stem = ""
    m_stem = re.search(r"【题目】([\s\S]*?)(?:\n【翻译】|\n【答案】|$)", text)
    if m_stem:
        stem = clean_text(m_stem.group(1))
    m_zh = re.search(r"【翻译】([\s\S]*?)(?:\n【答案】|\n【定位】|$)", text)
    if m_zh:
        zh_stem = clean_text(m_zh.group(1))
    m_exp = re.search(r"(【答案】[\s\S]*)$", text)
    exp = clean_text(m_exp.group(1)) if m_exp else text
    return stem, zh_stem, exp


def extract_evidence_quote(passage: str, analysis_text: str) -> str:
    m = re.search(r"【定位】([^\n]+(?:\n[^\n【]+)*)", analysis_text or "")
    if not m:
        return ""
    block = m.group(1)
    ascii_lines = [
        ln.strip()
        for ln in block.splitlines()
        if ln.strip() and not re.search(r"[\u4e00-\u9fff]", ln)
    ]
    if not ascii_lines:
        return ""
    candidate = re.sub(r"\s+", " ", " ".join(ascii_lines)).strip()
    candidate = candidate.strip("“”\"' ")
    norm_passage = re.sub(r"\s+", " ", passage)
    if len(candidate) >= 18 and candidate.lower() in norm_passage.lower():
        idx = norm_passage.lower().index(candidate.lower())
        return norm_passage[idx : idx + len(candidate)]
    for part in re.split(r"(?<=[.!?])\s+", candidate):
        part = part.strip(" \"'")
        if len(part) >= 22 and part.lower() in norm_passage.lower():
            idx = norm_passage.lower().index(part.lower())
            return norm_passage[idx : idx + len(part)]
    return ""


def clean_reading_analysis(text: str) -> str:
    text = clean_text(text)
    text = re.sub(r"\n?懒笔记[^\n]*", "", text)
    return clean_text(text)


def clean_translation_notes(notes: str) -> str:
    notes = clean_text(notes)
    idx_ref = notes.find("参考译文")
    if idx_ref != -1:
        tail = notes[idx_ref:]
        m_tag = re.search(
            r"\n(【(?:衔接|句\s*1|1|第\s*1\s*句|拆句|主干|要点|译点|总结构)[^\n]*】)",
            tail,
        )
        if m_tag:
            return clean_text(tail[m_tag.start() :])
        lines = [ln for ln in tail.splitlines() if "懒笔记" not in ln]
        return clean_text("\n".join(lines[2:] if len(lines) > 2 else lines))
    return notes


def clean_writing_notes(notes: str) -> str:
    lines = [ln for ln in clean_text(notes).splitlines() if "懒笔记" not in ln]
    return clean_text("\n".join(lines))


def clean_matching_analysis(text: str) -> tuple[str, str]:
    text = clean_text(text)
    anchor = ""
    m_a = re.search(r"【锚点】([^\n]+)", text)
    if m_a:
        anchor = m_a.group(1).strip()
    parts = re.split(r"(?=\n?【(?:答案|锚点|定位)】)", text)
    kept = []
    for p in parts:
        p = p.strip()
        if not p:
            continue
        if p.startswith("【定位】"):
            lines = p.splitlines()
            p = "\n".join(lines[:4])
        kept.append(p)
    return anchor, "\n".join(kept)[:550].strip()


def load_vocab_js() -> list[dict]:
    json_txt = subprocess.check_output(
        [
            "node",
            "-e",
            "const fs=require('fs'),vm=require('vm');let c=fs.readFileSync(process.argv[1],'utf8').replace(/^const\\s+VOCAB_DATA/m,'var VOCAB_DATA');const ctx={};vm.runInNewContext(c,ctx);process.stdout.write(JSON.stringify(ctx.VOCAB_DATA));",
            str(VOCAB_JS_PATH),
        ],
        text=True,
    )
    return json.loads(json_txt)


def main() -> None:
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    cues_map = json.loads(CUES_PATH.read_text(encoding="utf-8"))
    raw_vocab = load_vocab_js()

    vocab_by_word: dict[str, dict] = {}
    vocab_list: list[dict] = []
    for idx, item in enumerate(raw_vocab, start=1):
        word = item["word"].strip()
        phonetic = (item.get("phonetic") or "").replace("：", ":").strip()
        pos = (item.get("pos") or "").strip()
        meaning = (item.get("meaning") or "").strip()
        level = int(item.get("level") or 2)
        if level not in (1, 2, 3):
            level = 2
        entry = {
            "id": f"v:{word.lower()}",
            "no": idx,
            "term": word,
            "phonetic": phonetic,
            "pos": pos,
            "meaning": meaning,
            "level": level,
            "source": item.get("source") or "六级核心词汇",
            "examRefs": [],
            "examCount": 0,
            "example": "",
            "navigateTo": "",
        }
        vocab_by_word[word.lower()] = entry
        vocab_list.append(entry)

    paper_rows = cur.execute(
        """
        SELECT id, paper_key, year, month, set_no, audio_path
        FROM papers
        WHERE (year > 2023 OR (year = 2023 AND month >= 12))
          AND month IN (6, 12)
          AND paper_key NOT LIKE 'cet4-%'
          AND paper_key NOT LIKE '%kaoyan%'
        ORDER BY year DESC, month DESC, set_no ASC
        """
    ).fetchall()
    assert len(paper_rows) == 18, f"Expected 18 real papers (2023.12-2026.06), got {len(paper_rows)}"

    papers: list[dict] = []
    listenings: list[dict] = []
    clozes: list[dict] = []
    matchings: list[dict] = []
    readings: list[dict] = []
    writings: list[dict] = []
    translations: list[dict] = []

    listening_no = 0
    reading_no = 0

    for p_idx, (pid, pk, year, month, set_no, _ap) in enumerate(paper_rows, start=1):
        paper_title = f"{year}年{month}月 · 第{set_no}套"
        short_title = f"{year}.{month:02d} 第{set_no}套"
        is_latest_18 = (year, month) >= (2023, 12)

        audio_fname = f"cet6_{year}_{month:02d}_{set_no}.m4a"
        has_audio = (AUDIO_DIR / audio_fname).exists()
        audio_url = f"./audio/{audio_fname}" if has_audio else None

        # 1. Listening (sets 1 & 2)
        l_id = None
        if set_no in (1, 2):
            assert has_audio, f"Missing audio file for {pk}: {AUDIO_DIR / audio_fname}"
            listening_no += 1
            l_id = pk
            l_mat_row = cur.execute(
                "SELECT content_json FROM section_materials WHERE paper_id=? AND section='listening'",
                (pid,),
            ).fetchone()
            l_mat = json.loads(l_mat_row[0])
            cue_entry = cues_map.get(pk, {})
            cue_list = cue_entry.get("cues", [])
            cue_by_num = {c["from"]: c["start"] for c in cue_list}

            groups = []
            for gi, g in enumerate(l_mat.get("groups", []), start=1):
                q_from = int(g["from"])
                q_to = int(g["to"])
                sec = "A" if q_to <= 8 else ("B" if q_to <= 15 else "C")
                sec_label = (
                    "Long Conversation"
                    if sec == "A"
                    else ("Passage" if sec == "B" else "Recording / Lecture")
                )
                lines = [
                    {
                        "speaker": (ln.get("speaker") or "").strip(),
                        "en": clean_text(ln.get("en") or ""),
                        "cn": clean_text(ln.get("cn") or ""),
                    }
                    for ln in g.get("lines", [])
                    if (ln.get("en") or "").strip()
                ]
                groups.append(
                    {
                        "key": g["key"],
                        "number": gi,
                        "section": sec,
                        "label": f"{sec_label} · Q{q_from}–{q_to}",
                        "from": q_from,
                        "to": q_to,
                        "startSec": cue_by_num.get(q_from),
                        "lines": lines,
                    }
                )

            l_qs_rows = cur.execute(
                "SELECT q_no, group_key, options_json, answer, analysis_text FROM questions WHERE paper_id=? AND section='listening' ORDER BY q_no",
                (pid,),
            ).fetchall()
            assert len(l_qs_rows) == 25, f"Bad listening Q count in {pk}"
            l_qs = []
            for qno, gk, opts_js, ans, ana in l_qs_rows:
                sec = "A" if qno <= 8 else ("B" if qno <= 15 else "C")
                stem, zh_stem, exp = parse_listening_analysis(ana or "")
                l_qs.append(
                    {
                        "qNo": qno,
                        "section": sec,
                        "groupKey": gk,
                        "stem": stem,
                        "zhStem": zh_stem,
                        "options": [
                            {"k": o["key"], "text": o["text"].strip()}
                            for o in json.loads(opts_js)
                        ],
                        "answer": ans.strip(),
                        "explanation": exp,
                    }
                )

            listenings.append(
                {
                    "id": pk,
                    "no": listening_no,
                    "paperKey": pk,
                    "paperType": "real",
                    "year": year,
                    "month": month,
                    "setNo": set_no,
                    "title": paper_title,
                    "isLatest18": is_latest_18,
                    "audioUrl": audio_url,
                    "durationSec": cue_entry.get("duration"),
                    "cues": cue_list,
                    "groups": groups,
                    "questions": l_qs,
                }
            )

        # 2. Cloze (Section A, Q26-35)
        c_mat_row = cur.execute(
            "SELECT content_json FROM section_materials WHERE paper_id=? AND section='cloze'",
            (pid,),
        ).fetchone()
        c_mat = json.loads(c_mat_row[0])
        raw_passage = clean_text(c_mat["passage"])
        cloze_text = re.sub(r"__\(\d+\)__", "___", raw_passage)
        assert cloze_text.count("___") == 10, f"Expected 10 blanks in {pk}"

        c_qs_rows = cur.execute(
            "SELECT q_no, options_json, answer, analysis_text FROM questions WHERE paper_id=? AND section='cloze' ORDER BY q_no",
            (pid,),
        ).fetchall()
        assert len(c_qs_rows) == 10
        raw_wb = c_mat.get("word_bank") or json.loads(c_qs_rows[0][1])
        key_to_word = {w["key"].strip(): w["text"].strip() for w in raw_wb}

        answers: list[str] = []
        answer_keys: list[str] = []
        cloze_analyses: list[dict] = []
        ans_pos_map: dict[str, str] = {}

        temp_ans = [key_to_word[row[2].strip()] for row in c_qs_rows]
        parts = cloze_text.split("___")
        rebuilt = "".join(
            parts[i] + (f"[[{temp_ans[i]}]]" if i < len(temp_ans) else "")
            for i in range(len(parts))
        )
        sents = re.split(r"(?<=[.!?])\s+", rebuilt.replace("\n", " "))

        for qno, _opts, ans_key, ana in c_qs_rows:
            ans_key = ans_key.strip()
            word = key_to_word[ans_key]
            answers.append(word)
            answer_keys.append(ans_key)
            ana_clean = clean_text(ana or "")
            lines = ana_clean.splitlines()
            pos_line = ""
            if len(lines) >= 3 and re.match(
                r"^(名词|动词|形容词|副词|介词|连词|代词)", lines[2].strip()
            ):
                pos_line = lines[2].strip()
                ans_pos_map[word.lower()] = pos_line
            cloze_analyses.append(
                {
                    "qNo": qno,
                    "answer": f"{ans_key}. {word}",
                    "pos": pos_line,
                    "explanation": ana_clean,
                }
            )

        bank_items = []
        meaning_map = {}
        for wb in raw_wb:
            w = wb["text"].strip()
            wl = w.lower()
            v = vocab_by_word.get(wl)
            if not v:
                cands = [
                    re.sub(r"s$", "", wl),
                    re.sub(r"es$", "", wl),
                    re.sub(r"ed$", "", wl),
                    re.sub(r"d$", "", wl),
                    re.sub(r"ed$", "e", wl),
                    re.sub(r"ied$", "y", wl),
                    re.sub(r"ies$", "y", wl),
                    re.sub(r"ily$", "y", wl),
                    re.sub(r"ing$", "", wl),
                    re.sub(r"ing$", "e", wl),
                    re.sub(r"ly$", "", wl),
                    re.sub(r"our", "or", wl),
                    re.sub(r"ise$", "ize", wl),
                    re.sub(r"ment$", "", wl),
                    re.sub(r"ness$", "", wl),
                    re.sub(r"ation$", "ate", wl),
                    re.sub(r"tion$", "te", wl),
                    re.sub(r"al$", "", wl),
                    re.sub(r"er$", "", wl),
                ]
                for cand in cands:
                    if cand and cand in vocab_by_word:
                        v = vocab_by_word[cand]
                        break
            phonetic = v["phonetic"] if v else ""
            pos = ans_pos_map.get(wl) or (v["pos"] if v else "")
            meaning = v["meaning"] if v else ""
            meaning_map[w] = meaning
            bank_items.append(
                {
                    "key": wb["key"].strip(),
                    "word": w,
                    "phonetic": phonetic,
                    "pos": pos,
                    "meaning": meaning,
                }
            )
            sent = next((s for s in sents if f"[[{w}]]" in s), "")
            clean_sent = re.sub(r"\[\[([^\]]+)\]\]", r"\1", sent).strip()
            target_v = vocab_by_word.get(wl) or v
            if target_v is not None:
                if pk not in target_v["examRefs"]:
                    target_v["examRefs"].append(pk)
                    target_v["examCount"] = len(target_v["examRefs"])
                if not target_v["example"] and clean_sent:
                    target_v["example"] = clean_sent
                if not target_v["navigateTo"]:
                    target_v["navigateTo"] = f"#/cloze/{p_idx}"

        clozes.append(
            {
                "no": p_idx,
                "id": pk,
                "paperKey": pk,
                "paperType": "real",
                "year": year,
                "month": month,
                "setNo": set_no,
                "isLatest18": is_latest_18,
                "title": paper_title,
                "cn": f"Section A 选词填空 · {short_title}",
                "label": f"{year}.{month:02d} 套{set_no}",
                "group": "cet6",
                "text": cloze_text,
                "answers": answers,
                "answerKeys": answer_keys,
                "bank": bank_items,
                "meaning": meaning_map,
                "analyses": cloze_analyses,
            }
        )

        # 3. Matching (Section B, Q36-45)
        m_mat = json.loads(
            cur.execute(
                "SELECT content_json FROM section_materials WHERE paper_id=? AND section='matching'",
                (pid,),
            ).fetchone()[0]
        )
        m_qs_rows = cur.execute(
            "SELECT q_no, stem, answer, analysis_text FROM questions WHERE paper_id=? AND section='matching' ORDER BY q_no",
            (pid,),
        ).fetchall()
        assert len(m_qs_rows) == 10
        m_stmts = []
        for qno, stem, ans, ana in m_qs_rows:
            anchor, exp = clean_matching_analysis(ana or "")
            m_stmts.append(
                {
                    "qNo": qno,
                    "stem": clean_text(stem or ""),
                    "answer": ans.strip(),
                    "anchor": anchor,
                    "explanation": exp,
                }
            )
        matchings.append(
            {
                "id": pk,
                "no": p_idx,
                "paperKey": pk,
                "paperType": "real",
                "year": year,
                "month": month,
                "setNo": set_no,
                "isLatest18": is_latest_18,
                "paperTitle": paper_title,
                "title": clean_text(m_mat.get("title") or f"{paper_title} 长篇阅读"),
                "paragraphs": [
                    {"label": p["label"].strip(), "text": clean_text(p["text"])}
                    for p in m_mat.get("paragraphs", [])
                ],
                "statements": m_stmts,
            }
        )

        # 4. Reading1 & Reading2 (Section C, Q46-55 -> 42 passages)
        r_nos: list[int] = []
        for p_order, rsec in enumerate(("reading1", "reading2"), start=1):
            reading_no += 1
            r_nos.append(reading_no)
            rm_row = cur.execute(
                "SELECT content_json, translation_json FROM section_materials WHERE paper_id=? AND section=?",
                (pid, rsec),
            ).fetchone()
            rm_content = json.loads(rm_row[0])
            passage_text = clean_text(rm_content["passage"])
            raw_tr = (
                json.loads(rm_row[1]).get("passage_translation", "")
                if rm_row[1]
                else ""
            )
            zh_passage = extract_zh_passage(raw_tr)

            r_qs_rows = cur.execute(
                "SELECT q_no, stem, options_json, answer, analysis_text FROM questions WHERE paper_id=? AND section=? ORDER BY q_no",
                (pid, rsec),
            ).fetchall()
            assert len(r_qs_rows) == 5
            r_questions = []
            for qno, stem, opts_js, ans, ana in r_qs_rows:
                ev_quote = extract_evidence_quote(passage_text, ana or "")
                r_questions.append(
                    {
                        "n": qno,
                        "id": f"{pk}-q{qno}",
                        "stem": clean_text(stem or ""),
                        "options": [
                            {"k": o["key"], "text": o["text"].strip()}
                            for o in json.loads(opts_js)
                        ],
                        "answer": ans.strip(),
                        "explanation": clean_reading_analysis(ana or ""),
                        "evidenceQuote": ev_quote or None,
                    }
                )

            first_sent = clean_text(passage_text.split("\n")[0])
            short_topic = first_sent[:54] + ("…" if len(first_sent) > 54 else "")
            readings.append(
                {
                    "no": reading_no,
                    "id": f"{pk}-p{p_order}",
                    "paperKey": pk,
                    "paperType": "real",
                    "paperTitle": paper_title,
                    "year": year,
                    "month": month,
                    "setNo": set_no,
                    "passageOrder": p_order,
                    "isLatest18": is_latest_18,
                    "title": f"{short_title} · Passage {p_order}",
                    "subtitle": short_topic,
                    "text": passage_text,
                    "zhPassage": zh_passage,
                    "questions": r_questions,
                }
            )

        # 5. Writing (21 tasks)
        w_row = cur.execute(
            "SELECT content_json FROM section_materials WHERE paper_id=? AND section='writing'",
            (pid,),
        ).fetchone()
        w_mat = json.loads(w_row[0])
        w_prompt = strip_paper_banner(w_mat.get("prompt") or "")
        w_essay = clean_text(w_mat.get("model_essay") or "")
        w_cn = clean_text(w_mat.get("model_essay_cn") or "")
        w_notes = clean_writing_notes(w_mat.get("paragraph_notes") or "")
        m_wrange = re.search(
            r"at least\s+(\d+)\s+words[\s\S]*?no more than\s+(\d+)\s+words",
            w_prompt,
            re.I,
        )
        min_w = int(m_wrange.group(1)) if m_wrange else 150
        max_w = int(m_wrange.group(2)) if m_wrange else 200
        m_quote = re.search(r'[“"]([^"”]{10,100})', w_prompt)
        w_topic = m_quote.group(1).strip() if m_quote else f"CET-6 Writing ({pk})"
        if len(w_topic) > 48:
            w_topic = w_topic[:46] + "…"
        writings.append(
            {
                "id": f"w-{pk}",
                "no": p_idx,
                "paperKey": pk,
                "paperType": "real",
                "year": year,
                "month": month,
                "setNo": set_no,
                "isLatest18": is_latest_18,
                "group": "cet6",
                "label": paper_title,
                "enTitle": w_topic,
                "cnTitle": f"{paper_title} 作文",
                "minWords": min_w,
                "maxWords": max_w,
                "prompt": w_prompt,
                "checklist": [
                    "审清题目体裁与首句/提纲约束，确保不跑题、覆盖全部要求要点。",
                    f"篇幅控制在 {min_w}–{max_w} 词之间，采用三段式清晰推进（引题立意 → 论证展开 → 总结升华）。",
                    "注意高级词汇替换、主从复合句与衔接词使用，避免拼写与主谓一致低级失误。",
                ],
                "samples": [
                    {
                        "id": "s1",
                        "label": "参考范文",
                        "layout": "essay",
                        "content": w_essay,
                        "zhContent": w_cn,
                        "notes": w_notes,
                    }
                ],
            }
        )

        # 6. Translation (21 tasks)
        t_row = cur.execute(
            "SELECT content_json FROM section_materials WHERE paper_id=? AND section='translation'",
            (pid,),
        ).fetchone()
        t_mat = json.loads(t_row[0])
        t_prompt = strip_paper_banner(t_mat.get("prompt") or "")
        m_dir = re.search(r"Answer Sheet 2\.?\s*\n([\s\S]+)$", t_prompt)
        t_chinese = clean_text(m_dir.group(1) if m_dir else t_prompt)
        t_ref = clean_text(t_mat.get("reference_translation") or "")
        t_notes = clean_translation_notes(t_mat.get("sentence_notes") or "")
        t_topic = re.split(r"[，。]", t_chinese)[0][:18]
        translations.append(
            {
                "id": f"t-{pk}",
                "no": p_idx,
                "paperKey": pk,
                "paperType": "real",
                "year": year,
                "month": month,
                "setNo": set_no,
                "isLatest18": is_latest_18,
                "title": f"{paper_title} · {t_topic}",
                "prompt": t_chinese,
                "directions": "Directions: For this part, you are allowed 30 minutes to translate a passage from Chinese into English. You should write your answer on Answer Sheet 2.",
                "referenceTranslation": t_ref,
                "notes": t_notes,
            }
        )

        papers.append(
            {
                "paperKey": pk,
                "no": p_idx,
                "paperType": "real",
                "year": year,
                "month": month,
                "setNo": set_no,
                "title": paper_title,
                "shortTitle": short_title,
                "isLatest18": is_latest_18,
                "hasAudio": has_audio,
                "audioUrl": audio_url,
                "listeningId": l_id,
                "clozeNo": p_idx,
                "matchingId": pk,
                "readingNos": r_nos,
                "writingId": f"w-{pk}",
                "translationId": f"t-{pk}",
            }
        )

    # Append 6 standalone mock papers (mock-1..mock-6) with matched studio audio
    mock_papers = parse_all_mock_papers(vocab_by_word)
    assert len(mock_papers) == 6, f"Expected 6 mock papers, got {len(mock_papers)}"
    for mp in mock_papers:
        p_idx = len(papers) + 1
        pk = mp["paperKey"]
        set_no = mp["setNo"]
        paper_title = mp["title"]
        short_title = mp["shortTitle"]

        audio_fname = f"cet6_mock_{set_no}.m4a"
        assert (AUDIO_DIR / audio_fname).exists(), f"Missing mock audio {AUDIO_DIR / audio_fname}"
        listening_no += 1
        listenings.append(
            {
                "id": pk,
                "no": listening_no,
                "paperKey": pk,
                "paperType": "mock",
                "year": 2026,
                "month": 0,
                "setNo": set_no,
                "title": paper_title,
                "isLatest18": False,
                "audioUrl": mp["audioUrl"],
                "durationSec": mp["durationSec"],
                "cues": mp["cues"],
                "groups": mp["listeningGroups"],
                "questions": mp["listeningQuestions"],
            }
        )

        cloze = mp["cloze"]
        clozes.append(
            {
                "no": p_idx,
                "id": pk,
                "paperKey": pk,
                "paperType": "mock",
                "year": 2026,
                "month": 0,
                "setNo": set_no,
                "isLatest18": False,
                "title": paper_title,
                "cn": f"Section A 选词填空 · {short_title}",
                "label": short_title,
                "group": "cet6-mock",
                "text": cloze["text"],
                "zhPassage": cloze["zhPassage"],
                "answers": cloze["answers"],
                "answerKeys": cloze["answerKeys"],
                "bank": cloze["bank"],
                "meaning": cloze["meaning"],
                "analyses": cloze["analyses"],
            }
        )

        match = mp["matching"]
        matchings.append(
            {
                "id": pk,
                "no": p_idx,
                "paperKey": pk,
                "paperType": "mock",
                "year": 2026,
                "month": 0,
                "setNo": set_no,
                "isLatest18": False,
                "paperTitle": paper_title,
                "title": match["title"] or f"{paper_title} 长篇阅读",
                "paragraphs": match["paragraphs"],
                "statements": match["statements"],
            }
        )

        r_nos: list[int] = []
        for rd in mp["readings"]:
            reading_no += 1
            r_nos.append(reading_no)
            p_order = rd["order"]
            first_sent = clean_text(rd["text"].split("\n")[0])
            short_topic = first_sent[:54] + ("…" if len(first_sent) > 54 else "")
            readings.append(
                {
                    "no": reading_no,
                    "id": f"{pk}-p{p_order}",
                    "paperKey": pk,
                    "paperType": "mock",
                    "paperTitle": paper_title,
                    "year": 2026,
                    "month": 0,
                    "setNo": set_no,
                    "passageOrder": p_order,
                    "isLatest18": False,
                    "title": f"{short_title} · Passage {p_order}",
                    "subtitle": short_topic,
                    "text": rd["text"],
                    "zhPassage": rd["zhPassage"],
                    "questions": rd["questions"],
                }
            )

        wr = mp["writing"]
        writings.append(
            {
                "id": f"w-{pk}",
                "no": p_idx,
                "paperKey": pk,
                "paperType": "mock",
                "year": 2026,
                "month": 0,
                "setNo": set_no,
                "isLatest18": False,
                "group": "cet6-mock",
                "label": paper_title,
                "enTitle": wr["enTitle"],
                "cnTitle": f"{paper_title} 作文",
                "minWords": 150,
                "maxWords": 200,
                "prompt": wr["prompt"],
                "checklist": [
                    "审清题目体裁与要求，确保不跑题、覆盖全部要点。",
                    "篇幅控制在 150–200 词之间，采取清晰的三段式论证推进。",
                    "注重高级词汇替换、主从复合句与自然衔接，避免低级拼写错误。",
                ],
                "samples": [
                    {
                        "id": "s1",
                        "label": "高分范文",
                        "layout": "essay",
                        "content": wr["essay"],
                        "zhContent": wr["zhContent"],
                    }
                ],
            }
        )

        tr = mp["translation"]
        t_topic = re.split(r"[，。]", tr["prompt"])[0][:18]
        translations.append(
            {
                "id": f"t-{pk}",
                "no": p_idx,
                "paperKey": pk,
                "paperType": "mock",
                "year": 2026,
                "month": 0,
                "setNo": set_no,
                "isLatest18": False,
                "title": f"{paper_title} · {t_topic}",
                "prompt": tr["prompt"],
                "directions": "Directions: For this part, you are allowed 30 minutes to translate a passage from Chinese into English. You should write your answer on Answer Sheet 2.",
                "referenceTranslation": tr["referenceTranslation"],
                "notes": tr["notes"],
            }
        )

        papers.append(
            {
                "paperKey": pk,
                "no": p_idx,
                "paperType": "mock",
                "year": 2026,
                "month": 0,
                "setNo": set_no,
                "title": paper_title,
                "shortTitle": short_title,
                "isLatest18": False,
                "hasAudio": True,
                "audioUrl": mp["audioUrl"],
                "listeningId": pk,
                "clozeNo": p_idx,
                "matchingId": pk,
                "readingNos": r_nos,
                "writingId": f"w-{pk}",
                "translationId": f"t-{pk}",
            }
        )

    # Index true-exam occurrences ONLY across the 18 real past papers first
    def index_corpus_sentences(text: str, pk: str, nav: str, count_exam: bool) -> None:
        for sent in re.split(r"(?<=[.!?])\s+", text.replace("\n", " ")):
            sent = sent.strip()
            if len(sent) < 25 or len(sent) > 260:
                continue
            tokens = set(re.findall(r"[a-z]{3,}", sent.lower()))
            for tok in tokens:
                ve = vocab_by_word.get(tok)
                if ve is None:
                    continue
                if count_exam and pk not in ve["examRefs"]:
                    ve["examRefs"].append(pk)
                    ve["examCount"] = len(ve["examRefs"])
                if not ve["example"]:
                    ve["example"] = sent
                if not ve["navigateTo"]:
                    ve["navigateTo"] = nav

    for r in readings:
        index_corpus_sentences(
            r["text"], r["paperKey"], f"#/read/{r['no']}", r["paperType"] == "real"
        )
    for m in matchings:
        for p in m["paragraphs"]:
            index_corpus_sentences(
                p["text"], m["paperKey"], f"#/matching/{m['id']}", m["paperType"] == "real"
            )
    for l in listenings:
        for g in l["groups"]:
            full_en = " ".join(ln["en"] for ln in g["lines"])
            index_corpus_sentences(
                full_en, l["paperKey"], f"#/listening/{l['id']}", l["paperType"] == "real"
            )

    bank_out = {
        "papers": papers,
        "listenings": listenings,
        "clozes": clozes,
        "matchings": matchings,
        "readings": readings,
        "writings": writings,
        "translations": translations,
    }

    OUT_BANK.write_text(
        json.dumps(bank_out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    OUT_VOCAB.write_text(
        json.dumps(vocab_list, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    exam_matched = sum(1 for v in vocab_list if v["examCount"] > 0)
    print(f"Wrote {OUT_BANK} ({OUT_BANK.stat().st_size / 1024:.1f} KB)")
    print(f"Wrote {OUT_VOCAB} ({OUT_VOCAB.stat().st_size / 1024:.1f} KB)")
    print(
        f"Stats: papers={len(papers)}, listenings={len(listenings)} (Q={sum(len(l['questions']) for l in listenings)}), "
        f"clozes={len(clozes)}, matchings={len(matchings)}, readings={len(readings)} (Q={sum(len(r['questions']) for r in readings)}), "
        f"writings={len(writings)}, translations={len(translations)}, vocab={len(vocab_list)} (in_2023_2026_cloze={exam_matched})"
    )


if __name__ == "__main__":
    main()
