import { Fragment, useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import type {
  ClozePassage,
  ObjectiveQuestion,
  QuestionBankData,
  StudyStore,
} from "../types/quiz";
import {
  buildQuestionBankMarkdown,
  countWords,
  decodeProgressCode,
  downloadTextFile,
  encodeProgressCode,
  parseStudyStore,
} from "../lib/storage";
import { buildVocabDeck } from "../lib/vocab";
import { CopyIcon, DownloadIcon, SearchIcon, UploadIcon } from "./Icons";

interface BankHubViewProps {
  data: QuestionBankData;
  store: StudyStore;
  onNavigate: (hash: string) => void;
  onImportStore: (next: StudyStore) => void;
  onToast: (msg: string) => void;
}

type BankCategory =
  | "tf"
  | "terms"
  | "matching"
  | "readings"
  | "clozes"
  | "zongce"
  | "writings";

export function BankHubView({
  data,
  store,
  onNavigate,
  onImportStore,
  onToast,
}: BankHubViewProps) {
  const [category, setCategory] = useState<BankCategory>("readings");
  const [query, setQuery] = useState("");
  const [showAnswers, setShowAnswers] = useState(true);
  const [syncInput, setSyncInput] = useState("");
  const [openKeys, setOpenKeys] = useState<Record<string, boolean>>({
    "r-1": true,
    "c-1": true,
    "z-101": true,
    "w-w1": true,
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const totalReadingQ = useMemo(
    () => data.readings.reduce((acc, r) => acc + r.questions.length, 0),
    [data.readings]
  );
  const totalClozeB = useMemo(
    () => data.clozes.reduce((acc, c) => acc + c.answers.length, 0),
    [data.clozes]
  );
  const totalZongceB = useMemo(
    () => data.zongce.reduce((acc, z) => acc + z.answers.length, 0),
    [data.zongce]
  );
  const totalWritingSamples = useMemo(
    () => (data.writings || []).reduce((acc, w) => acc + w.samples.length, 0),
    [data.writings]
  );
  const vocabCount = useMemo(() => buildVocabDeck(data).length, [data]);

  const qNorm = query.trim().toLowerCase();

  const filteredReadings = useMemo(() => {
    if (!qNorm) return data.readings;
    return data.readings.filter((r) => {
      if (r.title.toLowerCase().includes(qNorm)) return true;
      if (r.text.toLowerCase().includes(qNorm)) return true;
      return r.questions.some(
        (q) =>
          q.stem.toLowerCase().includes(qNorm) ||
          q.options.some((o) => o.text.toLowerCase().includes(qNorm))
      );
    });
  }, [data.readings, qNorm]);

  const filterClozeList = (list: ClozePassage[]) => {
    if (!qNorm) return list;
    return list.filter((c) => {
      if (c.title.toLowerCase().includes(qNorm)) return true;
      if (c.cn && c.cn.toLowerCase().includes(qNorm)) return true;
      if (c.label && c.label.toLowerCase().includes(qNorm)) return true;
      if (c.text.toLowerCase().includes(qNorm)) return true;
      return c.bank.some(
        (b) =>
          b.word.toLowerCase().includes(qNorm) ||
          (b.meaning && b.meaning.toLowerCase().includes(qNorm))
      );
    });
  };

  const filteredClozes = useMemo(
    () => filterClozeList(data.clozes),
    [data.clozes, qNorm]
  );
  const filteredZongce = useMemo(
    () => filterClozeList(data.zongce),
    [data.zongce, qNorm]
  );

  const filterObjectives = (list: ObjectiveQuestion[]) => {
    if (!qNorm) return list;
    return list.filter(
      (o) =>
        o.prompt.toLowerCase().includes(qNorm) ||
        o.zh.toLowerCase().includes(qNorm) ||
        o.topic.toLowerCase().includes(qNorm) ||
        o.explanation.toLowerCase().includes(qNorm) ||
        o.options.some((opt) => opt.toLowerCase().includes(qNorm))
    );
  };

  const filteredTf = useMemo(() => filterObjectives(data.tf || []), [data.tf, qNorm]);
  const filteredTerms = useMemo(() => filterObjectives(data.terms || []), [data.terms, qNorm]);
  const filteredMatching = useMemo(
    () => filterObjectives(data.matching || []),
    [data.matching, qNorm]
  );

  const filteredWritings = useMemo(() => {
    const list = data.writings || [];
    if (!qNorm) return list;
    return list.filter((w) => {
      if (w.label.toLowerCase().includes(qNorm)) return true;
      if (w.cnTitle.toLowerCase().includes(qNorm)) return true;
      if (w.enTitle.toLowerCase().includes(qNorm)) return true;
      if (w.prompt.toLowerCase().includes(qNorm)) return true;
      return w.samples.some((s) => s.content.toLowerCase().includes(qNorm));
    });
  }, [data.writings, qNorm]);

  const toggleKey = (key: string) => {
    setOpenKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleExpandAll = (expand: boolean) => {
    const next: Record<string, boolean> = { ...openKeys };
    if (category === "readings") {
      filteredReadings.forEach((r) => {
        next[`r-${r.no}`] = expand;
      });
    } else if (category === "clozes") {
      filteredClozes.forEach((c) => {
        next[`c-${c.no}`] = expand;
      });
    } else if (category === "zongce") {
      filteredZongce.forEach((z) => {
        next[`z-${z.no}`] = expand;
      });
    } else {
      filteredWritings.forEach((w) => {
        next[`w-${w.id}`] = expand;
      });
    }
    setOpenKeys(next);
  };

  const handleDownloadJson = () => {
    downloadTextFile(
      "question-bank.json",
      JSON.stringify(data, null, 2) + "\n",
      "application/json;charset=utf-8"
    );
    onToast("已导出 JSON 完整题库（含阅读段落与写作范文）");
  };

  const handleDownloadMarkdown = () => {
    downloadTextFile(
      "question-bank.md",
      buildQuestionBankMarkdown(data),
      "text/markdown;charset=utf-8"
    );
    onToast("已导出 Markdown 完整复习卷");
  };

  const handleExportProgress = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `ge-writing-progress-${stamp}.json`,
      JSON.stringify(store, null, 2) + "\n",
      "application/json;charset=utf-8"
    );
    onToast("已导出学习进度与草稿备份");
  };

  const handleImportFile = async (ev: ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    ev.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseStudyStore(JSON.parse(text));
      if (!parsed) {
        onToast("文件格式不符合学习进度备份要求");
        return;
      }
      onImportStore(parsed);
      onToast("学习进度已导入");
    } catch {
      onToast("读取或解析 JSON 文件失败");
    }
  };

  const handleCopySyncCode = async () => {
    const code = encodeProgressCode(store);
    try {
      await navigator.clipboard.writeText(code);
      onToast("已复制跨设备进度口令，可在微信/手机端粘贴恢复");
    } catch {
      setSyncInput(code);
      onToast("已生成口令到下方输入框，请手动复制");
    }
  };

  const handleImportSyncCode = () => {
    const parsed = decodeProgressCode(syncInput);
    if (!parsed) {
      onToast("进度口令无效，请检查是否完整粘贴");
      return;
    }
    onImportStore(parsed);
    setSyncInput("");
    onToast("跨设备学习进度已成功恢复");
  };

  const renderClozeProse = (c: ClozePassage) => {
    const parts = c.text.split("___");
    const paragraphs: Array<
      Array<{ type: "text"; text: string } | { type: "blank"; index: number }>
    > = [[]];

    parts.forEach((part, idx) => {
      part.split("\n").forEach((chunk, cIdx) => {
        if (cIdx > 0) paragraphs.push([]);
        if (chunk.length > 0) {
          paragraphs[paragraphs.length - 1].push({ type: "text", text: chunk });
        }
      });
      if (idx < parts.length - 1) {
        paragraphs[paragraphs.length - 1].push({ type: "blank", index: idx });
      }
    });

    return (
      <div className="bank-prose">
        {paragraphs
          .filter((p) => p.length > 0)
          .map((tokens, pIdx) => (
            <p key={pIdx}>
              {tokens.map((tok, tIdx) => {
                if (tok.type === "text") {
                  return <Fragment key={tIdx}>{tok.text}</Fragment>;
                }
                return (
                  <span key={`b-${tok.index}`} className="bank-ans-badge tabular">
                    ({tok.index + 1}){" "}
                    {showAnswers ? c.answers[tok.index] : "____"}
                  </span>
                );
              })}
            </p>
          ))}
      </div>
    );
  };

  return (
    <section>
      <div className="hero">
        <div>
          <div className="hero-eyebrow">Question Bank Center</div>
          <h1>题库数据中心 · 全文检索与导出</h1>
          <p className="hero-desc">
            完整汇总全部六大题型真题库（正误判断 {(data.tf || []).length} 题、名词解释{" "}
            {(data.terms || []).length} 题、句意搭配 {(data.matching || []).length} 题、阅读{" "}
            {data.readings.length} 篇、完型 {data.clozes.length + data.zongce.length}{" "}
            篇、作文 {(data.writings || []).length} 题），支持一键导出 JSON / Markdown 与口令同步。
          </p>
        </div>

        <div className="hero-side">
          <div className="hero-actions">
            <button
              type="button"
              className="btn primary"
              onClick={handleDownloadJson}
            >
              <DownloadIcon />
              <span>下载 JSON 题库</span>
            </button>
            <button type="button" className="btn" onClick={handleDownloadMarkdown}>
              <DownloadIcon />
              <span>下载 Markdown 复习卷</span>
            </button>
            <button type="button" className="btn subtle" onClick={handleExportProgress}>
              <DownloadIcon />
              <span>导出进度文件</span>
            </button>
            <button
              type="button"
              className="btn subtle"
              onClick={() => fileInputRef.current?.click()}
            >
              <UploadIcon />
              <span>导入进度</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleImportFile}
            />
          </div>
        </div>
      </div>

      <div className="bank-summary-grid">
        <div className="summary-tile">
          <div className="summary-tile-label">公文客观三项</div>
          <div className="summary-tile-val tabular">
            {(data.tf || []).length +
              (data.terms || []).length +
              (data.matching || []).length}{" "}
            题
          </div>
          <div className="summary-tile-sub tabular">
            判断 {(data.tf || []).length} · 术语 {(data.terms || []).length} · 搭配{" "}
            {(data.matching || []).length}
          </div>
        </div>
        <div className="summary-tile">
          <div className="summary-tile-label">阅读理解</div>
          <div className="summary-tile-val tabular">{data.readings.length} 篇</div>
          <div className="summary-tile-sub tabular">
            {totalReadingQ} 题 · 含译文与证据定位
          </div>
        </div>
        <div className="summary-tile">
          <div className="summary-tile-label">完型 / 选词填空</div>
          <div className="summary-tile-val tabular">
            {data.clozes.length + data.zongce.length} 篇
          </div>
          <div className="summary-tile-sub tabular">
            {totalClozeB + totalZongceB} 空（公文 {data.clozes.length} + 综训{" "}
            {data.zongce.length}）
          </div>
        </div>
        <div className="summary-tile">
          <div className="summary-tile-label">作文与闪卡词库</div>
          <div className="summary-tile-val tabular">
            {(data.writings || []).length} 题 / {vocabCount} 词
          </div>
          <div className="summary-tile-sub tabular">
            含 {totalWritingSamples} 篇参考范文与译文
          </div>
        </div>
      </div>

      <div className="bank-controls">
        <div className="filter-pills">
          <button
            type="button"
            className={`fpill${category === "tf" ? " active" : ""}`}
            onClick={() => setCategory("tf")}
          >
            正误判断 ({filteredTf.length})
          </button>
          <button
            type="button"
            className={`fpill${category === "terms" ? " active" : ""}`}
            onClick={() => setCategory("terms")}
          >
            名词解释 ({filteredTerms.length})
          </button>
          <button
            type="button"
            className={`fpill${category === "matching" ? " active" : ""}`}
            onClick={() => setCategory("matching")}
          >
            句意搭配 ({filteredMatching.length})
          </button>
          <button
            type="button"
            className={`fpill${category === "readings" ? " active" : ""}`}
            onClick={() => setCategory("readings")}
          >
            阅读理解 ({filteredReadings.length})
          </button>
          <button
            type="button"
            className={`fpill${category === "clozes" ? " active" : ""}`}
            onClick={() => setCategory("clozes")}
          >
            公文选词 ({filteredClozes.length})
          </button>
          <button
            type="button"
            className={`fpill${category === "zongce" ? " active" : ""}`}
            onClick={() => setCategory("zongce")}
          >
            综训选词 ({filteredZongce.length})
          </button>
          <button
            type="button"
            className={`fpill${category === "writings" ? " active" : ""}`}
            onClick={() => setCategory("writings")}
          >
            作文与范文 ({filteredWritings.length})
          </button>
        </div>

        <div className="search-box">
          <span className="search-icon">
            <SearchIcon />
          </span>
          <input
            type="search"
            className="search-input"
            placeholder="搜索原文关键词、选项、单词或中文释义…"
            value={query}
            onChange={(ev) => setQuery(ev.target.value)}
          />
        </div>

        <button
          type="button"
          className={`btn small${showAnswers ? " active-toggle" : ""}`}
          onClick={() => setShowAnswers((v) => !v)}
        >
          {showAnswers ? "答案/范文：显示" : "答案/范文：隐藏"}
        </button>
        <button
          type="button"
          className="btn small"
          onClick={() => handleExpandAll(true)}
        >
          展开本页
        </button>
        <button
          type="button"
          className="btn small"
          onClick={() => handleExpandAll(false)}
        >
          收起本页
        </button>
      </div>

      <div className="sync-bar">
        <span className="practice-meta">
          <b>跨设备口令同步</b>（无服务器也能在手机与电脑之间迁移做题、错题与草稿）：
        </span>
        <button type="button" className="btn small" onClick={handleCopySyncCode}>
          <CopyIcon />
          <span>复制我的进度口令</span>
        </button>
        <input
          type="text"
          className="search-input sync-input"
          placeholder="粘贴以 GEW2: 开头的进度口令…"
          value={syncInput}
          onChange={(ev) => setSyncInput(ev.target.value)}
        />
        <button
          type="button"
          className="btn small primary"
          onClick={handleImportSyncCode}
          disabled={!syncInput.trim()}
        >
          导入恢复
        </button>
      </div>

      {(category === "tf" || category === "terms" || category === "matching") && (() => {
        const curList =
          category === "tf"
            ? filteredTf
            : category === "terms"
            ? filteredTerms
            : filteredMatching;
        return curList.length === 0 ? (
          <div className="empty-state">
            <h3>未找到匹配的客观题</h3>
            <p>尝试更换关键词或切换题库分类。</p>
          </div>
        ) : (
          <div className="obj-list">
            {curList.map((o, idx) => (
              <div key={o.id} className="bank-q" style={{ background: "var(--card)" }}>
                <div className="bank-item-title" style={{ marginBottom: 8 }}>
                  <span className="tag-badge">
                    #{idx + 1} · Unit {o.unitNumber} {o.topic}
                  </span>
                  {showAnswers && (
                    <span className="bank-ans-badge">
                      答案：{o.options[o.answer]}
                    </span>
                  )}
                  <button
                    type="button"
                    className="btn small ghost"
                    style={{ marginLeft: "auto" }}
                    onClick={() => onNavigate(`#/drill/${o.mode}`)}
                  >
                    去刷此类题 →
                  </button>
                </div>
                <div className="bank-q-stem">{o.prompt}</div>
                <div className="obj-zh" style={{ marginBottom: 8 }}>
                  {o.zh}
                </div>
                <div className="bank-q-opts">
                  {o.options.map((opt, oi) => (
                    <div
                      key={oi}
                      className={`bank-q-opt${
                        showAnswers && oi === o.answer ? " is-ans" : ""
                      }`}
                    >
                      {["A", "B", "C", "D"][oi]}) {opt}
                      {o.optionZh?.[oi] && o.optionZh[oi] !== opt
                        ? ` (${o.optionZh[oi]})`
                        : ""}
                    </div>
                  ))}
                </div>
                {showAnswers && (
                  <div className="obj-explain" style={{ marginTop: 8 }}>
                    <b>解析：</b>
                    {o.explanation}
                  </div>
                )}
              </div>
            ))}
          </div>
        );
      })()}

      {category === "readings" && (
        <div>
          {filteredReadings.length === 0 ? (
            <div className="empty-state">
              <h3>未找到匹配的阅读篇目</h3>
              <p>尝试更换关键词或切换题库分类。</p>
            </div>
          ) : (
            filteredReadings.map((r) => {
              const key = `r-${r.no}`;
              const isOpen = Boolean(openKeys[key]) || Boolean(qNorm);
              return (
                <div key={r.no} className="bank-item">
                  <button
                    type="button"
                    className="bank-item-head"
                    onClick={() => toggleKey(key)}
                  >
                    <div className="bank-item-title">
                      <span className="tag-badge">Passage {r.no}</span>
                      <span>{r.title}</span>
                      <span className="practice-meta tabular">
                        {r.questions.length} 题 · {countWords(r.text)} 词
                      </span>
                    </div>
                    <span className="practice-meta">
                      {isOpen ? "收起 ▲" : "展开 ▼"}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="bank-item-body">
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "flex-end",
                          marginBottom: 10,
                        }}
                      >
                        <button
                          type="button"
                          className="btn small primary"
                          onClick={() => onNavigate(`#/read/${r.no}`)}
                        >
                          去刷这一篇 →
                        </button>
                      </div>
                      <div className="bank-prose">
                        {r.text.split("\n\n").map((p, pi) => (
                          <p key={pi}>{p}</p>
                        ))}
                      </div>
                      <div className="bank-q-list">
                        {r.questions.map((q) => (
                          <div key={q.n} className="bank-q">
                            <div className="bank-q-stem">
                              {q.n}. {q.stem}
                              {showAnswers && (
                                <span
                                  className="bank-ans-badge"
                                  style={{ marginLeft: 8 }}
                                >
                                  答案 {q.answer}
                                </span>
                              )}
                            </div>
                            <div className="bank-q-opts">
                              {q.options.map((o) => (
                                <div
                                  key={o.k}
                                  className={`bank-q-opt${
                                    showAnswers && o.k === q.answer ? " is-ans" : ""
                                  }`}
                                >
                                  {o.k}) {o.text}
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {(category === "clozes" || category === "zongce") && (
        <div>
          {(category === "clozes" ? filteredClozes : filteredZongce).length === 0 ? (
            <div className="empty-state">
              <h3>未找到匹配的选词填空</h3>
              <p>尝试更换关键词或切换题库分类。</p>
            </div>
          ) : (
            (category === "clozes" ? filteredClozes : filteredZongce).map((c) => {
              const prefix = category === "clozes" ? "c" : "z";
              const key = `${prefix}-${c.no}`;
              const isOpen = Boolean(openKeys[key]) || Boolean(qNorm);

              return (
                <div key={c.no} className="bank-item">
                  <button
                    type="button"
                    className="bank-item-head"
                    onClick={() => toggleKey(key)}
                  >
                    <div className="bank-item-title">
                      <span className="tag-badge">
                        {c.label || `Unit ${c.no}`}
                      </span>
                      <span>{c.cn ? `${c.cn} · ${c.title}` : c.title}</span>
                      <span className="practice-meta tabular">
                        {c.bank.length} 词 · {c.answers.length} 空
                      </span>
                    </div>
                    <span className="practice-meta">
                      {isOpen ? "收起 ▲" : "展开 ▼"}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="bank-item-body">
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: 8,
                          marginBottom: 10,
                        }}
                      >
                        <span className="practice-meta">词库列表</span>
                        <button
                          type="button"
                          className="btn small primary"
                          onClick={() => onNavigate(`#/cloze/${c.no}`)}
                        >
                          去刷这一篇 →
                        </button>
                      </div>

                      <div className="bank-word-table">
                        {c.bank.map((b) => (
                          <span key={b.word} className="bank-word-pill">
                            <b>{b.word}</b>
                            {b.pos ? ` (${b.pos})` : ""}
                            {b.meaning ? ` ${b.meaning}` : ""}
                          </span>
                        ))}
                      </div>

                      {renderClozeProse(c)}

                      {showAnswers && (
                        <div className="bank-q" style={{ fontSize: 13 }}>
                          <b>答案序列：</b>
                          {c.answers.map((ans, idx) => (
                            <span
                              key={idx}
                              style={{ marginRight: 10, display: "inline-block" }}
                            >
                              ({idx + 1}) <b>{ans}</b>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {category === "writings" && (
        <div>
          {filteredWritings.length === 0 ? (
            <div className="empty-state">
              <h3>未找到匹配的作文题</h3>
              <p>尝试更换关键词或切换题库分类。</p>
            </div>
          ) : (
            filteredWritings.map((w) => {
              const key = `w-${w.id}`;
              const isOpen = Boolean(openKeys[key]) || Boolean(qNorm);
              return (
                <div key={w.id} className="bank-item">
                  <button
                    type="button"
                    className="bank-item-head"
                    onClick={() => toggleKey(key)}
                  >
                    <div className="bank-item-title">
                      <span className="tag-badge">{w.label}</span>
                      <span>
                        {w.cnTitle} · {w.enTitle}
                      </span>
                      <span className="practice-meta tabular">
                        {w.samples.length} 篇范文
                        {w.minWords ? ` · ${w.minWords}–${w.maxWords} 词` : ""}
                      </span>
                    </div>
                    <span className="practice-meta">
                      {isOpen ? "收起 ▲" : "展开 ▼"}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="bank-item-body">
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "flex-end",
                          marginBottom: 10,
                        }}
                      >
                        <button
                          type="button"
                          className="btn small primary"
                          onClick={() => onNavigate(`#/writing/${w.id}`)}
                        >
                          去练这一篇 →
                        </button>
                      </div>
                      <div className="bank-prose">
                        {w.prompt.split("\n\n").map((p, pi) => (
                          <p key={pi}>{p}</p>
                        ))}
                      </div>
                      {showAnswers &&
                        w.samples.map((s) => (
                          <div key={s.id} className="bank-q" style={{ marginBottom: 10 }}>
                            <div className="bank-q-stem">{s.label}</div>
                            <pre className="bank-sample-pre">{s.content}</pre>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </section>
  );
}
