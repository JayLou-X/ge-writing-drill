import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "..");
const DEFAULT_ZIP =
  "/Users/xieluo/.gemini/antigravity/brain/188fdbfc-b6ac-4be4-b098-acfe763404ea/.user_uploaded/media_1795926275554_ad6a9312.zip";
const zipPath = process.argv[2] || DEFAULT_ZIP;

function readZipEntry(entry) {
  return execFileSync("unzip", ["-p", zipPath, entry], {
    maxBuffer: 20 * 1024 * 1024,
  }).toString("utf8");
}

function loadWebZipData() {
  const sandbox = { window: {} };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  for (const entry of [
    "web/workbook.js",
    "web/course.js",
    "web/translations.js",
    "web/reading-evidence.js",
  ]) {
    vm.runInContext(readZipEntry(entry), sandbox, { filename: entry });
  }
  return sandbox.window;
}

const SOURCE_NAME_MAP = {
  "【00】复习目录.pdf": "复习目录",
  "【01】复习手册（打印版）.pdf": "复习手册",
  "【01】复习手册（长图版） (1).pdf": "复习手册长图版",
  "【02】习题册（无答案版）.pdf": "习题册（无答案版）",
  "【02】习题册（答案版）.pdf": "习题册（答案版）",
  "【03】作文结构思维导图（辅助记忆，非必看）.pdf": "思维导图",
};

function formatSources(sources) {
  if (!Array.isArray(sources)) return [];
  return sources.map((entry) => {
    const [rawName, p1, p2] = entry;
    const name = SOURCE_NAME_MAP[rawName] || rawName.replace(/\.pdf$/i, "");
    if (p1 !== undefined && p2 !== undefined && p2 !== p1) {
      return `${name} P${p1}-${p2}`;
    }
    if (p1 !== undefined) {
      return `${name} P${p1}`;
    }
    return name;
  });
}

function assert(cond, msg) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

function fnv1aHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffleArray(arr, seedStr) {
  const copy = [...arr];
  const rand = mulberry32(fnv1aHash(seedStr));
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const LETTERS = ["A", "B", "C", "D"];

const UNIT_CLOZE_META = {
  ch1: { no: 1, label: "Unit 1", enTitle: "Invitation Letter" },
  ch2: { no: 2, label: "Unit 2", enTitle: "Minutes of a Meeting" },
  ch3: { no: 3, label: "Unit 3", enTitle: "Memorandum of Understanding" },
  ch4: { no: 4, label: "Unit 4", enTitle: "Feasibility Study Report" },
  ch5: { no: 5, label: "Unit 5", enTitle: "Bid Notice" },
};

const WRITING_META = {
  wt1: { label: "习题册 Unit 1 · 缩进式", enTitle: "Invitation Letter (Indented)", layout: "indented", group: "unit" },
  wt2: { label: "习题册 Unit 1 · 齐头式", enTitle: "Invitation Letter (Block)", layout: "block", group: "unit" },
  wh1: { label: "手册 Unit 1 · 邀请函", enTitle: "Factory Acceptance Testing Invitation", layout: "block", group: "unit" },
  wt3: { label: "习题册 Unit 2 · 真题", enTitle: "Minutes of Class Meeting", layout: "structured", group: "unit" },
  wh2: { label: "手册 Unit 2 · 会议纪要", enTitle: "Beekeepers Association Minutes", layout: "structured", group: "unit" },
  wt4: { label: "习题册 Unit 3 · MOU", enTitle: "Memorandum of Understanding (Purpose)", layout: "structured", group: "unit" },
  wh3: { label: "手册 Unit 3 · MOU", enTitle: "Community Infrastructure MOU", layout: "structured", group: "unit" },
  wh4: { label: "手册 Unit 4 · 可研报告", enTitle: "Road Upgrade Feasibility Study", layout: "structured", group: "unit" },
  wh5: { label: "手册 Unit 5 · 招标公告", enTitle: "20 km Highway Bid Notice", layout: "structured", group: "unit" },
  we1: { label: "综训 1 · 求职邮件", enTitle: "Working Holiday Job Inquiry Email", layout: "structured", group: "zongxun" },
  we2: { label: "综训 2 · 议论文", enTitle: "Livestreaming E-commerce & Consumerism", layout: "essay", group: "zongxun" },
  we3: { label: "综训 3 · 说明议论", enTitle: "Bridges Between China and the West", layout: "essay", group: "zongxun" },
  we4: { label: "综训 4 · 观点对比", enTitle: "Rent Alone vs. Live With Parents", layout: "essay", group: "zongxun" },
  we5: { label: "综训 5 · 观点议论", enTitle: "AI and the Future Job Market", layout: "essay", group: "zongxun" },
  we6: { label: "综训 6 · 个人论述", enTitle: "Biggest Obstacle in Learning English", layout: "essay", group: "zongxun" },
  we7: { label: "综训 7 · 现象评析", enTitle: "Social Media and Daily Life", layout: "essay", group: "zongxun" },
  we8: { label: "综训 8 · 活动报告", enTitle: "Used Clothes Donation Report", layout: "structured", group: "zongxun" },
  we9: { label: "综训 9 · 看图作文", enTitle: "Fast Fashion and Waste", layout: "essay", group: "zongxun" },
  we10: { label: "综训 10 · 议论文", enTitle: "Enhancing Learning With AI", layout: "essay", group: "zongxun" },
  we11: { label: "综训 11 · 活动广告", enTitle: "Workshop on Bridging the Generation Gap", layout: "structured", group: "zongxun" },
};

function defaultChecklist(id, layout) {
  if (id === "wt1" || id === "wt2") {
    return [
      "写明发函方（COEC/公司）、日期、收件方及主题 Subject。",
      "写清活动事由、具体时间地点、费用承担方与联系人电话。",
      layout === "indented"
        ? "注意缩进式信头、日期居中偏右、段落首行缩进与落款对齐。"
        : "注意齐头式全部顶格左对齐，段落之间空一行。",
    ];
  }
  if (id === "wt3") {
    return [
      "交代会议主题、时间、地点、主持人与参会人员/缺席情况。",
      "围绕议程逐条记录水资源现状讨论、节水举措与具体分工。",
      "文末写明后续行动负责人、下次会议时间及记录人署名。",
    ];
  }
  if (id === "wt4") {
    return [
      "写明备忘录标题、签署日期及甲方、乙方全称与简称。",
      "清晰阐明合作宗旨（Purpose）、项目背景与双方基本共识。",
      "使用正式法律公文用语（如 entered into by and between、in the spirit of）。",
    ];
  }
  if (id === "we1") {
    return [
      "包含称呼、来信目的（申请 Working Holiday 职位）与自我介绍。",
      "围绕工作经验、语言能力与交通安排礼貌询问职位细节。",
      "礼貌致谢并附完整邮件落款与联系方式。",
    ];
  }
  if (id === "we8") {
    return [
      "按报告结构写明标题/背景、旧衣捐赠活动过程与参与人数。",
      "总结活动成果、受助反馈与校园反响。",
      "控制词数在 120–180 词，保持客观正式的报告口吻。",
    ];
  }
  if (id === "we11") {
    return [
      "开头用吸睛标题点明「弥合家庭代沟」讲座主题与受众痛点。",
      "清晰列出主讲嘉宾、互动环节、时间、地点与免费开放信息。",
      "结尾加号召性结语，词数控制在 120–180 词。",
    ];
  }
  return [
    "开头点明题干核心话题与个人核心立场/论点。",
    "主体段给出 2–3 个具体理由或例证支撑，逻辑衔接自然。",
    "结尾总结升华，检查词数（120–180 词）与语法拼写。",
  ];
}

function extractWordRange(prompt) {
  const m = prompt.match(/at least (\d+)\s+words[\s\S]*?no more\s+than (\d+)\s+words/i);
  if (m) return { minWords: Number(m[1]), maxWords: Number(m[2]) };
  const m2 = prompt.match(/(\d+)\s*[–-]\s*(\d+)\s+words/i);
  if (m2) return { minWords: Number(m2[1]), maxWords: Number(m2[2]) };
  return {};
}

const data = loadWebZipData();
const { workbook, course, translations, readingEvidence } = data;

// 1. Readings (22)
const readings = workbook.reading.map((r, idx) => {
  const tr = translations.reading[r.id];
  const evList = readingEvidence[r.id];
  assert(tr && tr.passage && Array.isArray(tr.questions), `Missing translation for ${r.id}`);
  assert(Array.isArray(evList) && evList.length === r.questions.length, `Missing evidence for ${r.id}`);

  const normPassage = r.passage.replace(/\s+/g, " ").toLowerCase();
  const questions = r.questions.map((q, qi) => {
    const trQ = tr.questions[qi];
    const [explanation, evidenceQuote] = evList[qi];
    assert(trQ && trQ.length === q.options.length + 1, `Bad q trans for ${r.id} Q${qi + 1}`);
    assert(q.answer >= 0 && q.answer < q.options.length, `Bad answer idx for ${r.id} Q${qi + 1}`);
    assert(
      evidenceQuote && normPassage.includes(evidenceQuote.replace(/\s+/g, " ").toLowerCase()),
      `Evidence quote not in passage for ${r.id} Q${qi + 1}: ${evidenceQuote}`
    );
    return {
      n: qi + 1,
      id: q.id,
      stem: q.prompt,
      zhStem: trQ[0],
      options: q.options.map((optText, oi) => ({
        k: LETTERS[oi],
        text: optText,
        zh: trQ[oi + 1],
      })),
      answer: LETTERS[q.answer],
      explanation,
      evidenceQuote,
    };
  });

  return {
    no: idx + 1,
    id: r.id,
    title: r.title,
    priority: r.priority,
    source: formatSources(r.source),
    text: r.passage,
    zhPassage: tr.passage,
    questions,
  };
});
assert(readings.length === 22, `Expected 22 readings, got ${readings.length}`);

// 2. Clozes: ch1..ch5 -> clozes (no: 1..5), c1..c11 -> zongce (no: 101..111)
function convertCloze(c, meta) {
  assert(!c.passage.includes("___"), `Cloze ${c.id} already contains ___`);
  const markers = c.passage.match(/\{(\d+)\}/g) || [];
  assert(markers.length === c.answers.length, `Cloze ${c.id} marker count mismatch`);
  markers.forEach((m, idx) => {
    assert(Number(m.slice(1, -1)) === idx + 1, `Cloze ${c.id} marker order mismatch: ${m}`);
  });
  const text = c.passage.replace(/\{(\d+)\}/g, "___");
  assert(text.split("___").length === c.answers.length + 1, `Cloze ${c.id} split mismatch`);

  const zhPassage = translations.cloze[c.id];
  assert(Boolean(zhPassage), `Missing cloze translation for ${c.id}`);
  const glossary = translations.glossary[c.id];
  assert(Boolean(glossary), `Missing cloze glossary for ${c.id}`);

  const meaning = {};
  const bankWords = seededShuffleArray(c.words, `${c.id}:bank`);
  if (
    bankWords.length > 1 &&
    c.answers.every((ans, idx) => bankWords[idx] === ans)
  ) {
    bankWords.push(bankWords.shift());
  }
  const bank = bankWords.map((word) => {
    const entry = glossary[word];
    assert(Array.isArray(entry) && entry.length >= 2, `Missing glossary word ${c.id}:${word}`);
    meaning[word] = entry[1];
    return {
      word,
      phonetic: entry[0],
      meaning: entry[1],
    };
  });

  for (const ans of c.answers) {
    assert(c.words.includes(ans), `Answer ${ans} missing from words in ${c.id}`);
  }

  return {
    no: meta.no,
    id: c.id,
    title: meta.enTitle || c.title,
    cn: c.title,
    label: meta.label,
    seq: meta.seq,
    group: meta.group,
    priority: c.priority,
    source: formatSources(c.source),
    text,
    zhPassage,
    answers: c.answers,
    bank,
    meaning,
  };
}

const rawHandbookClozes = workbook.cloze.filter((c) => c.id.startsWith("ch"));
const rawWorkbookClozes = workbook.cloze.filter((c) => !c.id.startsWith("ch"));

const clozes = rawHandbookClozes.map((c) => {
  const m = UNIT_CLOZE_META[c.id];
  assert(m, `Unknown handbook cloze ${c.id}`);
  return convertCloze(c, { ...m, group: "unit" });
});

const zongce = rawWorkbookClozes.map((c, idx) =>
  convertCloze(c, {
    no: 101 + idx,
    label: `综训 ${idx + 1}`,
    seq: idx + 1,
    group: "zc",
  })
);
assert(clozes.length === 5, `Expected 5 unit clozes, got ${clozes.length}`);
assert(zongce.length === 11, `Expected 11 zongce clozes, got ${zongce.length}`);

// 3. Writings: 9 unit/handbook tasks + 11 zongxun tasks = 20
const allRawWritings = [
  ...["wt1", "wt2", "wh1", "wt3", "wh2", "wt4", "wh3", "wh4", "wh5"].map((id) =>
    [...workbook.writing, ...course.handbookWriting].find((w) => w.id === id)
  ),
  ...workbook.writing.filter((w) => w.id.startsWith("we")),
];

const writings = allRawWritings.map((w, idx) => {
  assert(w, `Missing writing at idx ${idx}`);
  const meta = WRITING_META[w.id];
  assert(meta, `Missing writing meta for ${w.id}`);
  const tr = translations.writing[w.id];
  const zhPrompt = w.zh || (tr && tr[0]) || "";
  const zhSample = w.sampleZh || (tr && tr[1]) || "";
  assert(zhPrompt && zhSample, `Missing zh translation for writing ${w.id}`);
  const wordRange = extractWordRange(w.prompt);
  return {
    id: w.id,
    no: idx + 1,
    group: meta.group,
    label: meta.label,
    enTitle: meta.enTitle,
    cnTitle: w.title,
    priority: w.priority,
    source: formatSources(w.source),
    ...wordRange,
    prompt: w.prompt,
    zhPrompt,
    checklist: Array.isArray(w.checks) && w.checks.length > 0 ? w.checks : defaultChecklist(w.id, meta.layout),
    samples: [
      {
        id: "s1",
        label: "参考范文",
        layout: meta.layout,
        content: w.sample,
        zhContent: zhSample,
      },
    ],
  };
});
assert(writings.length === 20, `Expected 20 writings, got ${writings.length}`);

// 4. Objective sections: tf (55), terms (52), matching (37)
function mapObjective(mode, list) {
  return list.map((item) => {
    assert(item.prompt && item.zh && item.explanation, `Incomplete objective ${mode}:${item.id}`);
    assert(Array.isArray(item.options) && item.answer >= 0 && item.answer < item.options.length, `Bad options ${mode}:${item.id}`);
    const origOptionZh = item.optionZh || item.options;
    const indices = item.options.map((_, i) => i);
    const perm = mode === "tf" ? indices : seededShuffleArray(indices, item.id);
    const options = perm.map((idx) => item.options[idx]);
    const optionZh = perm.map((idx) => origOptionZh[idx] ?? item.options[idx]);
    const answer = perm.indexOf(item.answer);
    assert(
      answer >= 0 && options[answer] === item.options[item.answer],
      `Answer mismatch after shuffle ${mode}:${item.id}`
    );
    return {
      id: item.id,
      mode,
      unitNumber: item.unitNumber,
      topic: item.topic,
      prompt: item.prompt,
      zh: item.zh,
      options,
      optionZh,
      answer,
      explanation: item.explanation,
      source: formatSources(item.source),
    };
  });
}

function assertBalancedDistribution(mode, list) {
  const counts = {};
  for (const item of list) {
    counts[item.answer] = (counts[item.answer] || 0) + 1;
  }
  const total = list.length;
  for (let i = 0; i < 4; i += 1) {
    assert((counts[i] || 0) > 0, `${mode} missing option slot ${i}: ${JSON.stringify(counts)}`);
  }
  const maxCount = Math.max(...Object.values(counts));
  assert(
    maxCount / total <= 0.4,
    `${mode} answer distribution skewed (${maxCount}/${total}): ${JSON.stringify(counts)}`
  );
}

const tf = mapObjective("tf", course.tf);
const terms = mapObjective("terms", course.terms);
const matching = mapObjective("matching", course.matching);
assert(tf.length === 55, `Expected 55 tf, got ${tf.length}`);
assert(terms.length === 52, `Expected 52 terms, got ${terms.length}`);
assert(matching.length === 37, `Expected 37 matching, got ${matching.length}`);
assertBalancedDistribution("terms", terms);
assertBalancedDistribution("matching", matching);

const out = {
  readings,
  clozes,
  zongce,
  writings,
  tf,
  terms,
  matching,
};

const jsonStr = JSON.stringify(out, null, 2) + "\n";
fs.writeFileSync(path.join(ROOT, "src/data/question-bank.json"), jsonStr, "utf8");
if (fs.existsSync(path.join(ROOT, "data"))) {
  fs.writeFileSync(path.join(ROOT, "data/question-bank.json"), jsonStr, "utf8");
}

console.log(
  `Imported successfully from ${path.basename(zipPath)}:\n` +
    `  readings: ${readings.length} (${readings.reduce((s, r) => s + r.questions.length, 0)} questions)\n` +
    `  clozes (unit): ${clozes.length} (${clozes.reduce((s, c) => s + c.answers.length, 0)} blanks)\n` +
    `  zongce (workbook): ${zongce.length} (${zongce.reduce((s, c) => s + c.answers.length, 0)} blanks)\n` +
    `  writings: ${writings.length} (${writings.filter((w) => w.group === "unit").length} unit + ${writings.filter((w) => w.group === "zongxun").length} zongxun)\n` +
    `  tf: ${tf.length}, terms: ${terms.length}, matching: ${matching.length}`
);
