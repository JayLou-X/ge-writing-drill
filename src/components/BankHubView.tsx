import { Fragment, useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import type { Cet6BankData, StudyStore } from "../types/quiz";
import {
  buildCategoryTxt,
  buildQuestionBankMarkdown,
  decodeProgressCode,
  downloadTextFile,
  encodeProgressCode,
  parseStudyStore,
} from "../lib/storage";
import type { Cet6ExportCategory } from "../lib/storage";
import { buildVocabDeck } from "../lib/vocab";
import { CopyIcon, DownloadIcon, SearchIcon, UploadIcon } from "./Icons";

interface BankHubViewProps {
  data: Cet6BankData;
  store: StudyStore;
  onNavigate: (hash: string) => void;
  onImportStore: (next: StudyStore) => void;
  onToast: (msg: string) => void;
}

type BankCategory =
  | "listenings"
  | "clozes"
  | "matchings"
  | "readings"
  | "writings"
  | "translations";

const TXT_EXPORTS: Array<{ key: Cet6ExportCategory; label: string; filename: string }> = [
  { key: "listenings", label: "导出听力 TXT", filename: "01_六级听力真题与原文.txt" },
  { key: "clozes", label: "导出选词填空 TXT", filename: "02_六级选词填空.txt" },
  { key: "matchings", label: "导出长篇阅读 TXT", filename: "03_六级长篇阅读.txt" },
  { key: "readings", label: "导出仔细阅读 TXT", filename: "04_六级仔细阅读.txt" },
  { key: "writings", label: "导出作文范文 TXT", filename: "05_六级作文真题.txt" },
  { key: "translations", label: "导出段落翻译 TXT", filename: "06_六级段落翻译.txt" },
];

export function BankHubView({
  data,
  store,
  onNavigate,
  onImportStore,
  onToast,
}: BankHubViewProps) {
  const [category, setCategory] = useState<BankCategory>("listenings");
  const [query, setQuery] = useState("");
  const [showAnswers, setShowAnswers] = useState(true);
  const [syncInput, setSyncInput] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const vocabCount = useMemo(() => buildVocabDeck().length, []);
  const qNorm = query.trim().toLowerCase();

  const totalListeningQ = useMemo(
    () => data.listenings.reduce((a, l) => a + l.questions.length, 0),
    [data.listenings]
  );
  const totalReadingQ = useMemo(
    () => data.readings.reduce((a, r) => a + r.questions.length, 0),
    [data.readings]
  );

  const handleCopySyncCode = async () => {
    try {
      await navigator.clipboard.writeText(encodeProgressCode(store));
      onToast("已复制学习进度同步码，可在其他设备导入恢复");
    } catch {
      onToast("复制失败，请使用下方 JSON 备份文件");
    }
  };

  const handleApplySyncCode = () => {
    const parsed = decodeProgressCode(syncInput);
    if (!parsed) {
      onToast("同步码格式无效，请检查是否完整复制");
      return;
    }
    onImportStore(parsed);
    setSyncInput("");
    onToast("已从同步码恢复学习记录");
  };

  const handleFileChange = (ev: ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseStudyStore(JSON.parse(String(reader.result || "")));
        if (!parsed) throw new Error("invalid");
        onImportStore(parsed);
        onToast("已导入备份学习记录");
      } catch {
        onToast("备份文件格式不正确");
      }
    };
    reader.readAsText(file);
    ev.target.value = "";
  };

  const filteredListenings = useMemo(
    () =>
      !qNorm
        ? data.listenings
        : data.listenings.filter(
            (l) =>
              l.title.toLowerCase().includes(qNorm) ||
              l.questions.some(
                (q) =>
                  (q.stem || "").toLowerCase().includes(qNorm) ||
                  q.options.some((o) => o.text.toLowerCase().includes(qNorm))
              )
          ),
    [data.listenings, qNorm]
  );

  const filteredClozes = useMemo(
    () =>
      !qNorm
        ? data.clozes
        : data.clozes.filter(
            (c) =>
              c.title.toLowerCase().includes(qNorm) ||
              c.text.toLowerCase().includes(qNorm)
          ),
    [data.clozes, qNorm]
  );

  const filteredMatchings = useMemo(
    () =>
      !qNorm
        ? data.matchings
        : data.matchings.filter(
            (m) =>
              m.paperTitle.toLowerCase().includes(qNorm) ||
              m.title.toLowerCase().includes(qNorm) ||
              m.statements.some((s) => s.stem.toLowerCase().includes(qNorm))
          ),
    [data.matchings, qNorm]
  );

  const filteredReadings = useMemo(
    () =>
      !qNorm
        ? data.readings
        : data.readings.filter(
            (r) =>
              r.title.toLowerCase().includes(qNorm) ||
              r.text.toLowerCase().includes(qNorm) ||
              r.questions.some((q) => q.stem.toLowerCase().includes(qNorm))
          ),
    [data.readings, qNorm]
  );

  const filteredWritings = useMemo(
    () =>
      !qNorm
        ? data.writings
        : data.writings.filter(
            (w) =>
              w.label.toLowerCase().includes(qNorm) ||
              w.prompt.toLowerCase().includes(qNorm)
          ),
    [data.writings, qNorm]
  );

  const filteredTranslations = useMemo(
    () =>
      !qNorm
        ? data.translations
        : data.translations.filter(
            (t) =>
              t.title.toLowerCase().includes(qNorm) ||
              t.prompt.toLowerCase().includes(qNorm) ||
              t.referenceTranslation.toLowerCase().includes(qNorm)
          ),
    [data.translations, qNorm]
  );

  return (
    <section>
      <div className="hero">
        <div>
          <div className="hero-eyebrow">CET-6 Question Bank & Export</div>
          <h1>六级题库总览与导出中心</h1>
          <p className="hero-desc">
            近三年 18 套真题（2023.12–2026.06）+ 6 套独立模拟卷，共 {data.papers.length} 套完整试卷集中检索：支持单题型纯题目+答案 TXT 导出、完整 Markdown 题库下载，以及跨设备学习进度备份与恢复。
          </p>
        </div>

        <div className="hero-side">
          <div className="hero-stats">
            <span className="metric-chip tabular">
              听力 <b>{data.listenings.length}套/{totalListeningQ}题</b>
            </span>
            <span className="metric-chip tabular">
              仔细阅读 <b>{data.readings.length}篇/{totalReadingQ}题</b>
            </span>
            <span className="metric-chip tabular">
              核心词汇 <b>{vocabCount}词</b>
            </span>
          </div>
          <div className="hero-actions">
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                downloadTextFile(
                  "CET6-2023-2026-完整真题库.md",
                  buildQuestionBankMarkdown(data),
                  "text/markdown;charset=utf-8"
                );
                onToast("已导出完整六级 Markdown 真题库");
              }}
            >
              <DownloadIcon />
              <span>导出完整 Markdown</span>
            </button>
          </div>
        </div>
      </div>

      <div className="quiz-card" style={{ marginBottom: 16 }}>
        <div className="quiz-head">
          <h2>按题型导出纯题目+答案 TXT</h2>
        </div>
        <div className="hero-actions">
          {TXT_EXPORTS.map((item) => (
            <button
              key={item.key}
              type="button"
              className="btn small"
              onClick={() => {
                downloadTextFile(
                  item.filename,
                  buildCategoryTxt(data, item.key),
                  "text/plain;charset=utf-8"
                );
                onToast(`已导出 ${item.filename}`);
              }}
            >
              <DownloadIcon />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="quiz-card" style={{ marginBottom: 16 }}>
        <div className="quiz-head">
          <h2>学习进度备份与跨设备同步</h2>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <button type="button" className="btn small" onClick={handleCopySyncCode}>
            <CopyIcon />
            <span>复制同步码</span>
          </button>
          <button
            type="button"
            className="btn small"
            onClick={() => {
              downloadTextFile(
                `cet6-progress-${new Date().toISOString().slice(0, 10)}.json`,
                JSON.stringify(store, null, 2),
                "application/json"
              );
              onToast("已下载学习进度 JSON");
            }}
          >
            <DownloadIcon />
            <span>下载进度 JSON</span>
          </button>
          <button
            type="button"
            className="btn small"
            onClick={() => fileInputRef.current?.click()}
          >
            <UploadIcon />
            <span>导入 JSON 备份</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: "none" }}
            onChange={handleFileChange}
          />
          <input
            type="text"
            className="search-input"
            style={{ maxWidth: 260 }}
            placeholder="粘贴 CET6:... 同步码恢复进度"
            value={syncInput}
            onChange={(ev) => setSyncInput(ev.target.value)}
          />
          <button type="button" className="btn small primary" onClick={handleApplySyncCode}>
            恢复同步码
          </button>
        </div>
      </div>

      <div className="bank-controls">
        <div className="filter-pills">
          {(
            [
              { id: "listenings", label: `听力 (${filteredListenings.length})` },
              { id: "clozes", label: `选词填空 (${filteredClozes.length})` },
              { id: "matchings", label: `长篇阅读 (${filteredMatchings.length})` },
              { id: "readings", label: `仔细阅读 (${filteredReadings.length})` },
              { id: "writings", label: `作文 (${filteredWritings.length})` },
              { id: "translations", label: `翻译 (${filteredTranslations.length})` },
            ] as const
          ).map((c) => (
            <button
              key={c.id}
              type="button"
              className={`fpill${category === c.id ? " active" : ""}`}
              onClick={() => setCategory(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="toolbar-right">
          <div className="search-box">
            <span className="search-icon">
              <SearchIcon />
            </span>
            <input
              type="search"
              className="search-input"
              placeholder="搜索真题关键字..."
              value={query}
              onChange={(ev) => setQuery(ev.target.value)}
            />
          </div>
          <button
            type="button"
            className={`btn small${showAnswers ? " active-toggle" : ""}`}
            onClick={() => setShowAnswers((v) => !v)}
          >
            {showAnswers ? "隐藏答案" : "显示答案"}
          </button>
        </div>
      </div>

      <div className="bank-list">
        {category === "listenings" &&
          filteredListenings.map((l) => (
            <div key={l.id} className="quiz-card">
              <div className="obj-head">
                <span className="tag-badge">{l.title} · 听力 25 题（含音频）</span>
                <button
                  type="button"
                  className="btn small primary"
                  onClick={() => onNavigate(`#/listening/${l.id}`)}
                >
                  打开播放与刷题 →
                </button>
              </div>
              {showAnswers && (
                <div className="obj-explain" style={{ marginTop: 8 }}>
                  <b>答案速查：</b>
                  {l.questions.map((q) => `${q.qNo}.${q.answer}`).join("  ")}
                </div>
              )}
            </div>
          ))}

        {category === "clozes" &&
          filteredClozes.map((c) => (
            <div key={c.no} className="quiz-card">
              <div className="obj-head">
                <span className="tag-badge">{c.title} · 选词填空</span>
                <button
                  type="button"
                  className="btn small primary"
                  onClick={() => onNavigate(`#/cloze/${c.no}`)}
                >
                  去练习 →
                </button>
              </div>
              <p className="pcard-excerpt">{c.text.slice(0, 220)}…</p>
              {showAnswers && (
                <div className="obj-explain">
                  <b>答案：</b>
                  {c.answers.map((a, i) => `(${26 + i}) ${a}`).join("  ")}
                </div>
              )}
            </div>
          ))}

        {category === "matchings" &&
          filteredMatchings.map((m) => (
            <div key={m.id} className="quiz-card">
              <div className="obj-head">
                <span className="tag-badge">{m.paperTitle}</span>
                <button
                  type="button"
                  className="btn small primary"
                  onClick={() => onNavigate(`#/matching/${m.id}`)}
                >
                  去匹配 →
                </button>
              </div>
              <div className="q-stem">{m.title}</div>
              {showAnswers && (
                <div className="obj-explain">
                  <b>答案：</b>
                  {m.statements.map((s) => `${s.qNo}.${s.answer}`).join("  ")}
                </div>
              )}
            </div>
          ))}

        {category === "readings" &&
          filteredReadings.map((r) => (
            <div key={r.no} className="quiz-card">
              <div className="obj-head">
                <span className="tag-badge">{r.title}</span>
                <button
                  type="button"
                  className="btn small primary"
                  onClick={() => onNavigate(`#/read/${r.no}`)}
                >
                  精读做题 →
                </button>
              </div>
              <p className="pcard-excerpt">{r.text.slice(0, 220)}…</p>
              {showAnswers && (
                <div className="obj-explain">
                  <b>答案：</b>
                  {r.questions.map((q) => `${q.n}.${q.answer}`).join("  ")}
                </div>
              )}
            </div>
          ))}

        {category === "writings" &&
          filteredWritings.map((w) => (
            <div key={w.id} className="quiz-card">
              <div className="obj-head">
                <span className="tag-badge">{w.label}</span>
                <button
                  type="button"
                  className="btn small primary"
                  onClick={() => onNavigate(`#/writing/${w.id}`)}
                >
                  练笔对照 →
                </button>
              </div>
              <p style={{ marginTop: 8 }}>{w.prompt}</p>
              {showAnswers && w.samples[0] && (
                <Fragment>
                  <div className="obj-explain" style={{ whiteSpace: "pre-line" }}>
                    <b>参考范文：</b>
                    {"\n"}
                    {w.samples[0].content}
                  </div>
                </Fragment>
              )}
            </div>
          ))}

        {category === "translations" &&
          filteredTranslations.map((t) => (
            <div key={t.id} className="quiz-card">
              <div className="obj-head">
                <span className="tag-badge">{t.title}</span>
                <button
                  type="button"
                  className="btn small primary"
                  onClick={() => onNavigate(`#/translation/${t.id}`)}
                >
                  翻译练笔 →
                </button>
              </div>
              <p style={{ marginTop: 8 }}>{t.prompt}</p>
              {showAnswers && (
                <div className="obj-explain">
                  <b>参考译文：</b>
                  {t.referenceTranslation}
                </div>
              )}
            </div>
          ))}
      </div>
    </section>
  );
}
