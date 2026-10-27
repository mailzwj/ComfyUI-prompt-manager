// 提示词助手：action bar 按钮 + 居中模态框，模板存 localStorage
const STORAGE_KEY = "comfyui-prompt-manager.templates.v1";
const CATEGORY_KEY = "comfyui-prompt-manager.categories.v1";
const VAR_RE = /\{\{\{([^{}]+)\}\}\}/g;
const DBLCLICK_MS = 400;

function loadTemplates() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) return [];
    // 兼容存量数据：缺失 category 字段视为未分类
    return list.map(t => ({ ...t, category: typeof t.category === "string" ? t.category : "" }));
  } catch {
    return [];
  }
}

function saveTemplates(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

function loadCategories() {
  try {
    const raw = localStorage.getItem(CATEGORY_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter(c => typeof c === "string" && c.trim()) : [];
  } catch {
    return [];
  }
}

function saveCategories(list) {
  localStorage.setItem(CATEGORY_KEY, JSON.stringify(list));
}

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function extractVars(content) {
  const vars = [];
  for (const m of content.matchAll(VAR_RE)) {
    const name = m[1].trim();
    if (name && !vars.includes(name)) vars.push(name);
  }
  return vars;
}

function mergePrompt(content, values) {
  return content.replace(VAR_RE, (full, raw) => {
    const value = values[raw.trim()];
    return value ? value : full;
  });
}

function mergedHtml(content, values) {
  let html = "";
  let last = 0;
  for (const m of content.matchAll(VAR_RE)) {
    html += esc(content.slice(last, m.index));
    const value = values[m[1].trim()];
    html += value ? `<span class="cpm-filled">${esc(value)}</span>` : `<span class="cpm-unfilled">${esc(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  html += esc(content.slice(last));
  return html || '<span class="cpm-muted">（空内容）</span>';
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function formatTime(ts) {
  const d = new Date(ts);
  const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

const CSS = `
.cpm-overlay{position:fixed;inset:0;z-index:3000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55)}
.cpm-panel{display:flex;flex-direction:column;width:68vw;height:75vh;overflow:hidden;border-radius:6px;background:#0d0e12;box-shadow:0 24px 64px rgba(0,0,0,.55);color:#e8eaf0;font-family:inherit;font-size:14px}
.cpm-header{height:56px;flex-shrink:0;display:flex;align-items:center;justify-content:space-between;padding:0 20px;border-bottom:1px solid #23262e;background:#101116}
.cpm-title{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:600;color:#f2f4f8}
.cpm-title svg{color:#5b8cff}
.cpm-close{width:32px;height:32px;display:flex;align-items:center;justify-content:center;border:none;border-radius:8px;background:transparent;color:#98a0ad;cursor:pointer}
.cpm-close:hover{background:#1c1f26;color:#e8eaf0}
.cpm-body{flex:1;min-height:0;overflow-y:auto}
.cpm-main{max-width:860px;margin:0 auto;padding:24px 20px 48px}
.cpm-toolbar{display:flex;align-items:center;justify-content:space-between;margin-bottom:16px}
.cpm-toolbar-actions{display:flex;align-items:center;gap:8px}
.cpm-create-wrap{position:relative;display:inline-flex}
.cpm-create-trigger{display:inline-flex;align-items:center;gap:4px}
.cpm-create-menu{position:absolute;top:calc(100% + 4px);right:0;z-index:10;min-width:128px;padding:4px;background:#1a1d23;border:1px solid #2a2e37;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.5)}
.cpm-create-item{display:block;width:100%;padding:6px 10px;font-size:13px;text-align:left;border:none;border-radius:6px;background:transparent;color:#c6cbd4;cursor:pointer}
.cpm-create-item:hover{background:#232733;color:#e8eaf0}
.cpm-count{font-size:13px;color:#98a0ad}
.cpm-btn{padding:4px 10px;font-size:12px;border-radius:6px;border:1px solid #2a2e37;background:transparent;color:#c6cbd4;cursor:pointer;transition:background .15s,border-color .15s,color .15s}
.cpm-btn:hover{background:#1c1f26;color:#e8eaf0}
.cpm-btn:disabled{opacity:.6;cursor:default}
.cpm-btn-primary{background:#5b8cff;border-color:#5b8cff;color:#fff}
.cpm-btn-primary:hover{background:#6f9bff;color:#fff}
.cpm-btn-danger{color:#f0564f}
.cpm-btn-danger:hover{background:rgba(240,86,79,.1);border-color:rgba(240,86,79,.4);color:#ff6b63}
.cpm-card{background:#16181d;border:1px solid #23262e;border-radius:10px;padding:14px 16px;margin-bottom:12px}
.cpm-card:hover{border-color:#323845}
.cpm-card-top{display:flex;align-items:baseline;justify-content:space-between;gap:12px}
.cpm-card-name{font-size:14px;font-weight:600;color:#f2f4f8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cpm-card-time{flex-shrink:0;font-size:12px;color:#5f6672}
.cpm-card-scenario{margin-top:6px;font-size:13px;color:#98a0ad;line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.cpm-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.cpm-chip{font-size:11px;line-height:1;padding:4px 8px;border-radius:999px;background:rgba(91,140,255,.12);border:1px solid rgba(91,140,255,.28);color:#8fb0ff}
.cpm-card-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:12px}
.cpm-view-head{margin-bottom:20px}
.cpm-view-title{font-size:16px;font-weight:600;color:#f2f4f8}
.cpm-field{margin-bottom:16px}
.cpm-label{display:block;margin-bottom:6px;font-size:12px;color:#98a0ad}
.cpm-input{width:100%;box-sizing:border-box;padding:8px 10px;font-size:13px;background:#101216;border:1px solid #2a2e37;border-radius:8px;color:#e8eaf0;outline:none}
.cpm-input:focus{border-color:#5b8cff}
.cpm-textarea{min-height:180px;resize:vertical;line-height:1.6;font-family:ui-monospace,SFMono-Regular,Consolas,monospace}
.cpm-textarea-sm{min-height:72px;resize:vertical;line-height:1.5}
.cpm-var-preview{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px;font-size:12px}
.cpm-muted{color:#5f6672}
.cpm-error{min-height:18px;margin-bottom:4px;font-size:12px;color:#f0564f}
.cpm-foot{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-top:20px}
.cpm-scenario-note{margin:-8px 0 16px;padding:10px 12px;font-size:13px;line-height:1.5;color:#98a0ad;background:#14161b;border:1px solid #23262e;border-radius:8px}
.cpm-section-label{margin:4px 0 12px;font-size:13px;font-weight:600;color:#c6cbd4}
.cpm-merged{min-height:96px;padding:12px;font-size:13px;line-height:1.7;white-space:pre-wrap;word-break:break-word;background:#101216;border:1px solid #2a2e37;border-radius:8px;color:#c9ced8;font-family:ui-monospace,SFMono-Regular,Consolas,monospace}
.cpm-filled{color:#6fd39a}
.cpm-unfilled{color:#f0b45c}
.cpm-empty{display:flex;flex-direction:column;align-items:center;gap:12px;padding:72px 0;color:#5f6672}
.cpm-empty svg{color:#3a4150}
.cpm-empty-text{font-size:14px}
.cpm-foot-between{justify-content:space-between}
.cpm-tabs{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:14px}
.cpm-tab{display:inline-flex;align-items:center;gap:5px;padding:4px 12px;font-size:13px;border-radius:999px;background:#16181d;border:1px solid #2a2e37;color:#c6cbd4;cursor:pointer}
.cpm-tab:hover{background:#1c1f26;color:#e8eaf0}
.cpm-tab.active{background:#5b8cff;border-color:#5b8cff;color:#fff}
.cpm-tab-x{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;padding:0;font-size:13px;line-height:1;border:none;border-radius:50%;background:transparent;color:inherit;opacity:.65;cursor:pointer}
.cpm-tab-x:hover{opacity:1;background:rgba(255,255,255,.18)}
.cpm-tab-cat{cursor:grab;user-select:none;-webkit-user-select:none}
.cpm-tab-cat:active{cursor:grabbing}
.cpm-tab-dragging{opacity:.4}
.cpm-drop-left{box-shadow:-3px 0 0 0 #5b8cff}
.cpm-drop-right{box-shadow:3px 0 0 0 #5b8cff}
.cpm-cat-form{display:flex;align-items:center;gap:8px;margin:-6px 0 14px}
.cpm-cat-input{flex:1;width:auto;max-width:260px}
.cpm-cat-form-label{flex-shrink:0;font-size:13px;color:#98a0ad;white-space:nowrap}
select.cpm-input{cursor:pointer}
button:has(.cpm-ab-icon){width:30px;height:30px;min-width:30px;padding:0;gap:0;border-radius:4px;background-color:#5b8cff;color:#fff;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}
button:has(.cpm-ab-icon):hover{background-color:#6f9bff;color:#fff}
`;

let overlayEl = null;
let mainEl = null;
let view = { name: "list" };
let pendingDeleteId = null;
let deleteTimer = null;
let cssInjected = false;
let createMenuOpen = false;
let activeCat = "";
let addingCategory = false;
let renamingCat = null;
let dragCat = null;
let lastTabClick = { cat: null, at: 0 };

function injectCss() {
  if (cssInjected) return;
  cssInjected = true;
  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);
}

function varChipsHtml(vars) {
  if (!vars.length) return '<span class="cpm-muted">未检测到变量（格式：{{{变量名}}}）</span>';
  return '<span class="cpm-muted">提取到的变量：</span>' + vars.map(v => `<span class="cpm-chip">${esc(v)}</span>`).join("");
}

function createMenuHtml() {
  return `<div class="cpm-create-wrap">
    <button class="cpm-btn cpm-btn-primary cpm-create-trigger" data-act="toggle-create">＋ 新建模板<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button>
    <div class="cpm-create-menu"${createMenuOpen ? "" : " hidden"}>
      <button class="cpm-create-item" data-act="create-form">表单输入</button>
      <button class="cpm-create-item" data-act="import">导入</button>
    </div>
  </div>`;
}

function tabsHtml() {
  const categories = loadCategories();
  const tab = (key, label, extra) => `<span class="cpm-tab${activeCat === key ? " active" : ""}" data-act="tab" data-cat="${esc(key)}">${label}${extra || ""}</span>`;
  const catTab = c => `<span class="cpm-tab cpm-tab-cat${activeCat === c ? " active" : ""}" draggable="true" data-act="tab" data-cat="${esc(c)}" title="拖拽调整顺序 · 双击重命名">${esc(c)}<button class="cpm-tab-x" draggable="false" data-act="delete-category" data-cat="${esc(c)}" title="删除分类「${esc(c)}」">×</button></span>`;
  return `<div class="cpm-tabs">
    ${tab("", "全部")}
    ${categories.map(catTab).join("")}
    ${tab("__none__", "未分类")}
    <button class="cpm-tab cpm-tab-add" data-act="add-category" title="新增分类">＋</button>
  </div>${addingCategory ? `<div class="cpm-cat-form">
    <input class="cpm-input cpm-cat-input" id="cpm-new-cat" type="text" placeholder="输入分类名称，回车确认" autofocus>
    <button class="cpm-btn cpm-btn-primary" data-act="save-category">确定</button>
    <button class="cpm-btn" data-act="cancel-category">取消</button>
  </div>` : ""}${renamingCat ? `<div class="cpm-cat-form">
    <span class="cpm-cat-form-label">重命名「${esc(renamingCat)}」为</span>
    <input class="cpm-input cpm-cat-input" id="cpm-rename-cat" type="text" value="${esc(renamingCat)}" placeholder="输入新名称，回车确认">
    <button class="cpm-btn cpm-btn-primary" data-act="save-rename">确定</button>
    <button class="cpm-btn" data-act="cancel-rename">取消</button>
  </div>` : ""}`;
}

function emptyHtml(msg) {
  return `<div class="cpm-empty">
    <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 13h6M9 17h4"/></svg>
    <div class="cpm-empty-text">${msg || "还没有提示词模板"}</div>
    ${createMenuHtml()}
  </div>`;
}

function listHtml() {
  const templates = loadTemplates();
  const filtered = activeCat === "" ? templates
    : activeCat === "__none__" ? templates.filter(t => !t.category)
    : templates.filter(t => t.category === activeCat);
  if (!filtered.length) return tabsHtml() + emptyHtml(activeCat === "" ? "还没有提示词模板" : "该分类下还没有模板");
  const cards = filtered.map(t => {
    const vars = extractVars(t.content);
    const confirming = pendingDeleteId === t.id;
    return `<div class="cpm-card">
      <div class="cpm-card-top">
        <span class="cpm-card-name">${esc(t.name)}</span>
        <span class="cpm-card-time">${formatTime(t.updatedAt)}</span>
      </div>
      ${t.scenario ? `<div class="cpm-card-scenario">${esc(t.scenario)}</div>` : ""}
      ${vars.length ? `<div class="cpm-chips">${vars.map(v => `<span class="cpm-chip">${esc(v)}</span>`).join("")}</div>` : ""}
      <div class="cpm-card-actions">
        <button class="cpm-btn cpm-btn-primary" data-act="apply" data-id="${t.id}">应用</button>
        <button class="cpm-btn" data-act="copy-template" data-id="${t.id}" title="复制模板原文">复制</button>
        <button class="cpm-btn" data-act="edit" data-id="${t.id}">编辑</button>
        <button class="cpm-btn cpm-btn-danger" data-act="delete" data-id="${t.id}">${confirming ? "确认删除" : "删除"}</button>
      </div>
    </div>`;
  }).join("");
  return `${tabsHtml()}<div class="cpm-toolbar">
    <span class="cpm-count">共 ${filtered.length} 个模板</span>
    <div class="cpm-toolbar-actions">
      ${createMenuHtml()}
      <button class="cpm-btn" data-act="export">导出</button>
    </div>
  </div>${cards}`;
}

function formHtml() {
  const editing = view.id ? loadTemplates().find(t => t.id === view.id) : null;
  const categories = loadCategories();
  const catSel = editing ? editing.category || "" : view.cat || "";
  return `<div class="cpm-view-head"><span class="cpm-view-title">${editing ? "编辑模板" : "新建模板"}</span></div>
  <div class="cpm-field">
    <label class="cpm-label">模板名称</label>
    <input class="cpm-input" id="cpm-name" type="text" placeholder="例如：写实人像通用提示词" value="${editing ? esc(editing.name) : ""}">
  </div>
  <div class="cpm-field">
    <label class="cpm-label">分类</label>
    <select class="cpm-input" id="cpm-category">
      <option value=""${catSel === "" ? " selected" : ""}>未分类</option>
      ${categories.map(c => `<option value="${esc(c)}"${c === catSel ? " selected" : ""}>${esc(c)}</option>`).join("")}
    </select>
  </div>
  <div class="cpm-field">
    <label class="cpm-label">提示词内容（变量用 {{{变量名}}} 标记）</label>
    <textarea class="cpm-input cpm-textarea" id="cpm-content" placeholder="输入提示词，需要填写的部分写成 {{{变量名}}},例如：一只{{{动物}}}站在{{{场景}}}">${editing ? esc(editing.content) : ""}</textarea>
    <div class="cpm-var-preview" id="cpm-var-preview"></div>
  </div>
  <div class="cpm-field">
    <label class="cpm-label">使用场景说明</label>
    <textarea class="cpm-input cpm-textarea-sm" id="cpm-scenario" placeholder="这个模板适合什么场景？例如：写实人像摄影，85mm 镜头">${editing ? esc(editing.scenario) : ""}</textarea>
  </div>
  <div class="cpm-error" id="cpm-form-error"></div>
  <div class="cpm-foot">
    <button class="cpm-btn" data-act="back">取消</button>
    <button class="cpm-btn cpm-btn-primary" data-act="save">保存</button>
  </div>`;
}

function applyHtml(t) {
  const vars = extractVars(t.content);
  const inputs = vars.map(v => `<div class="cpm-field">
    <label class="cpm-label">${esc(v)}</label>
    <input class="cpm-input" type="text" data-var="${esc(v)}" placeholder="填写 ${esc(v)} 的值">
  </div>`).join("");
  return `<div class="cpm-view-head"><span class="cpm-view-title">${esc(t.name)}</span></div>
  ${t.scenario ? `<div class="cpm-scenario-note">${esc(t.scenario)}</div>` : ""}
  ${vars.length ? `<div class="cpm-section-label">变量填写</div>${inputs}` : '<div class="cpm-muted" style="margin-bottom:16px">该模板没有变量，可直接复制。</div>'}
  <div class="cpm-field">
    <label class="cpm-label">合并后的提示词（绿色为已填值，黄色为未填变量）</label>
    <div class="cpm-merged" id="cpm-merged"></div>
  </div>
  <div class="cpm-foot cpm-foot-between">
    <button class="cpm-btn" data-act="back">← 返回列表</button>
    <button class="cpm-btn cpm-btn-primary" data-act="copy">复制提示词</button>
  </div>`;
}

function render() {
  if (!mainEl) return;
  mainEl.innerHTML = view.name === "list" ? listHtml() : view.name === "form" ? formHtml() : applyHtml(loadTemplates().find(x => x.id === view.id));
  bindLiveEvents();
}

function bindLiveEvents() {
  const newCat = mainEl.querySelector("#cpm-new-cat");
  if (newCat) {
    newCat.addEventListener("keydown", e => { if (e.key === "Enter") saveCategory(); });
    newCat.focus();
    return;
  }
  const renameCat = mainEl.querySelector("#cpm-rename-cat");
  if (renameCat) {
    renameCat.addEventListener("keydown", e => { if (e.key === "Enter") saveRename(); });
    renameCat.focus();
    renameCat.select();
    return;
  }
  const content = mainEl.querySelector("#cpm-content");
  if (content) {
    const preview = mainEl.querySelector("#cpm-var-preview");
    const update = () => { preview.innerHTML = varChipsHtml(extractVars(content.value)); };
    content.addEventListener("input", update);
    update();
    return;
  }
  const merged = mainEl.querySelector("#cpm-merged");
  if (!merged) return;
  const t = loadTemplates().find(x => x.id === view.id);
  const inputs = [...mainEl.querySelectorAll("input[data-var]")];
  const update = () => {
    const values = {};
    for (const input of inputs) values[input.dataset.var] = input.value.trim();
    merged.innerHTML = mergedHtml(t.content, values);
  };
  for (const input of inputs) input.addEventListener("input", update);
  update();
}

function handleDelete(id) {
  if (pendingDeleteId === id) {
    saveTemplates(loadTemplates().filter(t => t.id !== id));
    pendingDeleteId = null;
    clearTimeout(deleteTimer);
  } else {
    pendingDeleteId = id;
    clearTimeout(deleteTimer);
    deleteTimer = setTimeout(() => { pendingDeleteId = null; render(); }, 3000);
  }
}

function saveCategory() {
  const el = mainEl.querySelector("#cpm-new-cat");
  const name = el ? el.value.trim() : "";
  if (!name) return;
  const cats = loadCategories();
  if (cats.includes(name)) { alert(`分类「${name}」已存在`); return; }
  cats.push(name);
  saveCategories(cats);
  addingCategory = false;
  render();
}

function startRename(cat) {
  if (!cat || cat === "__none__") return;
  addingCategory = false;
  createMenuOpen = false;
  renamingCat = cat;
  render();
}

function saveRename() {
  const el = mainEl.querySelector("#cpm-rename-cat");
  const name = el ? el.value.trim() : "";
  const from = renamingCat;
  if (!from) return;
  if (!name) { alert("分类名称不能为空"); return; }
  if (name === from) { renamingCat = null; render(); return; }
  const cats = loadCategories();
  if (cats.includes(name)) { alert(`分类「${name}」已存在`); return; }
  cats[cats.indexOf(from)] = name;
  saveCategories(cats);
  const list = loadTemplates();
  let changed = false;
  for (const t of list) if (t.category === from) { t.category = name; changed = true; }
  if (changed) saveTemplates(list);
  if (activeCat === from) activeCat = name;
  renamingCat = null;
  render();
}

function reorderCategory(from, to) {
  const cats = loadCategories();
  const a = cats.indexOf(from);
  const b = cats.indexOf(to);
  if (a < 0 || b < 0 || a === b) return;
  cats.splice(a, 1);
  cats.splice(b, 0, from);
  saveCategories(cats);
  render();
}

function deleteCategory(cat) {
  saveCategories(loadCategories().filter(c => c !== cat));
  const list = loadTemplates();
  let changed = false;
  for (const t of list) if (t.category === cat) { t.category = ""; changed = true; }
  if (changed) saveTemplates(list);
  if (activeCat === cat) activeCat = "";
  if (renamingCat === cat) renamingCat = null;
  render();
}

function saveForm() {
  const nameEl = mainEl.querySelector("#cpm-name");
  const contentEl = mainEl.querySelector("#cpm-content");
  const scenarioEl = mainEl.querySelector("#cpm-scenario");
  const categoryEl = mainEl.querySelector("#cpm-category");
  const errEl = mainEl.querySelector("#cpm-form-error");
  const name = nameEl.value.trim();
  const content = contentEl.value;
  if (!name) { errEl.textContent = "请填写模板名称"; return; }
  if (!content.trim()) { errEl.textContent = "请填写提示词内容"; return; }
  const category = categoryEl ? categoryEl.value : "";
  const list = loadTemplates();
  if (view.id) {
    const t = list.find(x => x.id === view.id);
    Object.assign(t, { name, content, scenario: scenarioEl.value.trim(), category, updatedAt: Date.now() });
  } else {
    list.unshift({ id: newId(), name, content, scenario: scenarioEl.value.trim(), category, updatedAt: Date.now() });
  }
  saveTemplates(list);
  view = { name: "list" };
  render();
}

function fallbackCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch { ok = false; }
  ta.remove();
  return ok;
}

function copyText(btn, text) {
  const label = btn.textContent;
  const finish = ok => {
    btn.textContent = ok ? "已复制" : "复制失败";
    btn.disabled = true;
    setTimeout(() => { btn.textContent = label; btn.disabled = false; }, 1500);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => finish(true), () => finish(fallbackCopy(text)));
  } else {
    finish(fallbackCopy(text));
  }
}

function closeCreateMenu() {
  if (!createMenuOpen) return;
  createMenuOpen = false;
  const menu = mainEl && mainEl.querySelector(".cpm-create-menu");
  if (menu) menu.hidden = true;
}

function clearDropMark() {
  if (!overlayEl) return;
  for (const el of overlayEl.querySelectorAll(".cpm-drop-left,.cpm-drop-right")) el.classList.remove("cpm-drop-left", "cpm-drop-right");
}

function importTemplates() {
  closeCreateMenu();
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json,application/json";
  input.onchange = () => {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      let parsed;
      try { parsed = JSON.parse(reader.result); } catch { alert("导入失败：文件不是有效的 JSON"); return; }
      // 兼容两种格式：旧版为模板数组；新版为 { categories, templates } 对象
      let items;
      let importedCats = [];
      if (Array.isArray(parsed)) {
        items = parsed;
      } else if (parsed && Array.isArray(parsed.templates)) {
        items = parsed.templates;
        importedCats = Array.isArray(parsed.categories) ? parsed.categories : [];
      } else {
        alert("导入失败：JSON 根节点必须是模板数组或包含 templates 的对象"); return;
      }
      const byId = new Map(loadTemplates().map(t => [t.id, t]));
      const cats = loadCategories();
      for (const c of importedCats) if (typeof c === "string" && c.trim() && !cats.includes(c)) cats.push(c);
      let count = 0;
      for (const item of items) {
        if (!item || typeof item.name !== "string" || !item.name.trim() || typeof item.content !== "string") continue;
        const id = typeof item.id === "string" && item.id ? item.id : newId();
        // 存量数据无 category 字段时归入未分类
        const category = typeof item.category === "string" ? item.category.trim() : "";
        if (category && !cats.includes(category)) cats.push(category);
        byId.set(id, {
          id,
          name: item.name.trim(),
          content: item.content,
          scenario: typeof item.scenario === "string" ? item.scenario.trim() : "",
          category,
          updatedAt: Number(item.updatedAt) || Date.now(),
        });
        count++;
      }
      if (!count) { alert("导入失败：文件中没有可用的模板"); return; }
      saveTemplates([...byId.values()]);
      saveCategories(cats);
      render();
    };
    reader.readAsText(file);
  };
  input.click();
}

function exportTemplates() {
  const d = new Date();
  const p = n => String(n).padStart(2, "0");
  const stamp = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
  const blob = new Blob([JSON.stringify({ categories: loadCategories(), templates: loadTemplates() }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `prompt-manager-${stamp}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function buildOverlay() {
  overlayEl = document.createElement("div");
  overlayEl.className = "cpm-overlay";
  overlayEl.innerHTML = `<div class="cpm-panel"><div class="cpm-header">
    <div class="cpm-title"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 9h8M8 13h5"/></svg>提示词助手</div>
    <button class="cpm-close" title="关闭" aria-label="关闭"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
  </div>
  <div class="cpm-body"><div class="cpm-main"></div></div></div>`;
  mainEl = overlayEl.querySelector(".cpm-main");
  overlayEl.querySelector(".cpm-close").onclick = closeModal;
  overlayEl.onclick = e => { if (e.target === overlayEl) closeModal(); };
  overlayEl.addEventListener("dragstart", e => {
    const tab = e.target.closest(".cpm-tab-cat");
    if (!tab) return;
    dragCat = tab.dataset.cat;
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", dragCat);
    tab.classList.add("cpm-tab-dragging");
  });
  overlayEl.addEventListener("dragover", e => {
    if (!dragCat) return;
    clearDropMark();
    const tab = e.target.closest(".cpm-tab-cat");
    if (!tab || tab.dataset.cat === dragCat) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    const cats = loadCategories();
    tab.classList.add(cats.indexOf(dragCat) < cats.indexOf(tab.dataset.cat) ? "cpm-drop-right" : "cpm-drop-left");
  });
  overlayEl.addEventListener("drop", e => {
    const tab = e.target.closest(".cpm-tab-cat");
    if (!tab || !dragCat) return;
    e.preventDefault();
    reorderCategory(dragCat, tab.dataset.cat);
  });
  overlayEl.addEventListener("dragend", () => {
    dragCat = null;
    clearDropMark();
    const dragging = overlayEl && overlayEl.querySelector(".cpm-tab-dragging");
    if (dragging) dragging.classList.remove("cpm-tab-dragging");
  });
  mainEl.onclick = e => {
    if (!e.target.closest(".cpm-create-wrap")) closeCreateMenu();
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    const { act, id } = btn.dataset;
    switch (act) {
      case "toggle-create": createMenuOpen = !createMenuOpen; render(); break;
      case "create-form": createMenuOpen = false; view = { name: "form", cat: activeCat !== "__none__" ? activeCat : "" }; render(); break;
      case "import": importTemplates(); break;
      case "export": exportTemplates(); break;
      case "tab": {
        // 每次点击都会重渲染，原生 dblclick 无法命中，这里按点击间隔自行判定
        const cat = btn.dataset.cat || "";
        const now = Date.now();
        const isRepeat = btn.classList.contains("cpm-tab-cat") && lastTabClick.cat === cat && now - lastTabClick.at < DBLCLICK_MS;
        lastTabClick = { cat, at: now };
        if (isRepeat) { startRename(cat); break; }
        activeCat = cat;
        addingCategory = false;
        render();
        break;
      }
      case "add-category": addingCategory = true; renamingCat = null; render(); break;
      case "cancel-category": addingCategory = false; render(); break;
      case "save-category": saveCategory(); break;
      case "cancel-rename": renamingCat = null; render(); break;
      case "save-rename": saveRename(); break;
      case "delete-category": deleteCategory(btn.dataset.cat); break;
      case "back": view = { name: "list" }; render(); break;
      case "edit": view = { name: "form", id }; render(); break;
      case "apply": view = { name: "apply", id }; render(); break;
      case "delete": handleDelete(id); render(); break;
      case "save": saveForm(); break;
      case "copy": {
        const t = loadTemplates().find(x => x.id === view.id);
        const values = {};
        for (const input of mainEl.querySelectorAll("input[data-var]")) values[input.dataset.var] = input.value.trim();
        copyText(btn, mergePrompt(t.content, values));
        break;
      }
      case "copy-template": {
        const t = loadTemplates().find(x => x.id === id);
        if (t) copyText(btn, t.content);
        break;
      }
    }
  };
  document.body.appendChild(overlayEl);
}

function openModal() {
  if (overlayEl) return;
  view = { name: "list" };
  buildOverlay();
  render();
  window.addEventListener("keydown", onKeyDown, true);
}

function onKeyDown(e) {
  if (e.key !== "Escape" || !overlayEl) return;
  e.stopPropagation();
  e.preventDefault();
  if (createMenuOpen) { closeCreateMenu(); return; }
  if (renamingCat) { renamingCat = null; render(); return; }
  if (addingCategory) { addingCategory = false; render(); return; }
  closeModal();
}

function closeModal() {
  clearTimeout(deleteTimer);
  pendingDeleteId = null;
  activeCat = "";
  addingCategory = false;
  renamingCat = null;
  dragCat = null;
  lastTabClick = { cat: null, at: 0 };
  createMenuOpen = false;
  window.removeEventListener("keydown", onKeyDown, true);
  overlayEl.remove();
  overlayEl = null;
  mainEl = null;
}

const extension = {
  name: "ComfyUI.PromptManager",
  get actionBarButtons() {
    return [{
      icon: "icon-[lucide--message-square-text] cpm-ab-icon",
      label: "",
      tooltip: "提示词助手",
      onClick: () => openModal(),
    }];
  },
};

function registerExtension() {
  const app = window.comfyAPI?.app?.app ?? window.app;
  if (!app) return false;
  for (const target of [app, app.extensionManager]) {
    if (target && typeof target.registerExtension === "function") {
      target.registerExtension(extension);
      injectCss();
      return true;
    }
  }
  return false;
}

if (!registerExtension()) {
  // 扩展文件可能先于 app 实例就绪被导入，短暂轮询等待
  const timer = setInterval(() => {
    if (registerExtension()) clearInterval(timer);
  }, 150);
  setTimeout(() => {
    clearInterval(timer);
    console.error("[ComfyUI-prompt-manager] 注册失败：未找到 registerExtension");
  }, 10000);
}
