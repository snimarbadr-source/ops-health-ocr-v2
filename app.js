/* ========= بيانات ========= */
const LOCS = ["لوس", "ساندي", "بوليتو", "خارج الخدمة"];

let rows = []; // {id, code, name, loc}
let editingId = null;

const $ = (id) => document.getElementById(id);

/* ========= عناصر ========= */
const rowsTbody = $("rowsTbody");
const finalText = $("finalText");

const receiverName = $("receiverName");
const receiverCode = $("receiverCode");
const deputyName = $("deputyName");
const deputyCode = $("deputyCode");
const notesEl = $("notes");

const imageInput = $("imageInput");
const dropzone = $("dropzone");
const runOcrBtn = $("runOcrBtn");
const ocrRaw = $("ocrRaw");

const addRowBtn = $("addRowBtn");
const copyBtn = $("copyBtn");
const clearAllBtn = $("clearAllBtn");

/* Progress */
const ocrProgressWrap = $("ocrProgressWrap");
const ocrProgressText = $("ocrProgressText");
const ocrProgressFill = $("ocrProgressFill");

/* ========= مودال ========= */
const modalOverlay = $("modalOverlay");
const modalTitle = $("modalTitle");
const modalClose = $("modalClose");
const modalSave = $("modalSave");
const modalDelete = $("modalDelete");
const mCode = $("mCode");
const mName = $("mName");
const mLoc = $("mLoc");

/* ========= أدوات ========= */
const uid = () => Math.random().toString(36).slice(2, 10);

function sanitizeArabicName(s) {
  return (s || "")
    .replace(/[^\u0600-\u06FF\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function sanitizeCode(s) {
  return (s || "")
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .replace(/-/g, "")
    .trim();
}

function removeJunkSymbols(s) {
  return (s || "").replace(/[#!@\$%\^&\*\(\)\[\]\{\}_=+\\|;:'",.<>\/\?~`]+/g, " ");
}

function extractCodeAndName(line) {
  let clean = removeJunkSymbols(line)
    .replace(/\u200f|\u200e/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!clean) return null;

  const codeMatch = clean.match(/([A-Za-z]{1,4}\s*-\s*\d{1,3}|[A-Za-z]{1,4}\s*\d{1,3})/);
  if (!codeMatch) return null;

  const rawCode = codeMatch[0];
  const code = sanitizeCode(rawCode);

  let namePart = clean.replace(rawCode, " ").trim();
  const name = sanitizeArabicName(namePart);

  if (!code || !name) return null;
  return { code, name };
}

function autoSplitToModalFields(text) {
  const item = extractCodeAndName(text);
  if (!item) return false;
  mCode.value = item.code;
  mName.value = item.name;
  return true;
}

/* ========= رندر ========= */
function renderRows() {
  const html = rows.map(r => {
    const locPill = `<span class="pill">${escapeHtml(r.loc)}</span>`;
    return `
      <tr data-id="${r.id}">
        <td>${escapeHtml(r.code)}</td>
        <td>${escapeHtml(r.name)}</td>
        <td>${locPill}</td>
        <td>
          <div class="t-actions">
            <button class="btn small btn-secondary" data-action="edit">تعديل</button>
            <button class="btn small btn-ghost" data-action="dup">نسخ</button>
          </div>
        </td>
      </tr>
    `;
  }).join("");

  rowsTbody.innerHTML = html;
  rebuildFinalText();
}

function escapeHtml(s){
  return String(s || "")
    .replaceAll("&","&amp;")
    .replaceAll("<","&lt;")
    .replaceAll(">","&gt;")
    .replaceAll('"',"&quot;")
    .replaceAll("'","&#039;");
}

/* ========= النص النهائي ========= */
function rebuildFinalText() {
  const rName = sanitizeArabicName(receiverName.value);
  const rCode = sanitizeCode(receiverCode.value);
  const dName = sanitizeArabicName(deputyName.value);
  const dCode = sanitizeCode(deputyCode.value);
  const notes = (notesEl.value || "").trim();

  const groups = { "لوس": [], "ساندي": [], "بوليتو": [], "خارج الخدمة": [] };

  for (const r of rows) {
    if (!groups[r.loc]) groups[r.loc] = [];
    groups[r.loc].push(r);
  }

  let inFieldCount = 0;
  if (dName && dCode) inFieldCount += 1; // النائب ينحسب
  for (const loc of ["لوس", "ساندي", "بوليتو"]) inFieldCount += (groups[loc]?.length || 0);

  const offCount = (groups["خارج الخدمة"]?.length || 0);

  const lines = [];
  lines.push("📌 استلام العمليات 📌");
  lines.push("");
  lines.push(`المستلم : ${rName || "—"}${rCode ? " | " + rCode : ""}`);
  lines.push("");
  lines.push(`النائب : ${dName || "—"}${dCode ? " | " + dCode : ""}`);
  lines.push("");
  lines.push(`عدد و اسماء الوحدات الاسعافيه في الميدان :{${inFieldCount}}`);
  lines.push("");
  lines.push("🏥 مستشفى لوس");
  lines.push(formatGroup(groups["لوس"]));
  lines.push("");
  lines.push("🏥 مستشفى ساندي");
  lines.push(formatGroup(groups["ساندي"]));
  lines.push("");
  lines.push("🏥 مستشفى بوليتو");
  lines.push(formatGroup(groups["بوليتو"]));
  lines.push("");
  lines.push(`خارج الخدمة : (${offCount})`);
  if (offCount > 0) lines.push(formatGroup(groups["خارج الخدمة"]));
  lines.push("");
  lines.push("🎙️ تم استلام العمليات و جاهزون للتعامل مع البلاغات");
  lines.push("");
  lines.push(`الملاحظات : ${notes || "—"}`);

  finalText.value = lines.join("\n");
}

function formatGroup(arr){
  if (!arr || arr.length === 0) return "—";
  return arr.map(x => `${x.name} | ${x.code}`).join("\n");
}

/* ========= مودال ========= */
function openModal(mode, row) {
  modalOverlay.classList.remove("hidden");
  if (mode === "add") {
    editingId = null;
    modalTitle.textContent = "إضافة سطر";
    modalDelete.classList.add("hidden");
    mCode.value = "";
    mName.value = "";
    mLoc.value = "لوس";
    mCode.focus();
  } else {
    editingId = row.id;
    modalTitle.textContent = "تعديل السطر";
    modalDelete.classList.remove("hidden");
    mCode.value = row.code;
    mName.value = row.name;
    mLoc.value = row.loc;
    mName.focus();
  }
}

function closeModal() {
  modalOverlay.classList.add("hidden");
  editingId = null;
}

function saveModal() {
  autoSplitToModalFields(mCode.value);
  autoSplitToModalFields(mName.value);

  const code = sanitizeCode(mCode.value);
  const name = sanitizeArabicName(mName.value);
  const loc = LOCS.includes(mLoc.value) ? mLoc.value : "لوس";

  if (!code || !name) {
    alert("لازم الكود + الاسم.");
    return;
  }

  if (editingId) {
    const idx = rows.findIndex(r => r.id === editingId);
    if (idx !== -1) rows[idx] = { ...rows[idx], code, name, loc };
  } else {
    rows.unshift({ id: uid(), code, name, loc });
  }

  closeModal();
  renderRows();
}

function deleteModal() {
  if (!editingId) return;
  rows = rows.filter(r => r.id !== editingId);
  closeModal();
  renderRows();
}

["paste","input"].forEach(evt=>{
  mCode.addEventListener(evt, ()=> queueMicrotask(()=> autoSplitToModalFields(mCode.value)));
  mName.addEventListener(evt, ()=> queueMicrotask(()=> autoSplitToModalFields(mName.value)));
});

/* ========= OCR ========= */
let selectedImageFile = null;

imageInput.addEventListener("change", (e) => {
  selectedImageFile = e.target.files?.[0] || null;
});

dropzone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropzone.classList.add("dragover");
});
dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
dropzone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropzone.classList.remove("dragover");
  const f = e.dataTransfer.files?.[0];
  if (f) selectedImageFile = f;
});

async function preprocessImageToCanvas(file) {
  const img = new Image();
  img.decoding = "async";
  const url = URL.createObjectURL(file);
  try {
    await new Promise((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error("Image load failed"));
      img.src = url;
    });

    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(img.width * scale);
    canvas.height = Math.floor(img.height * scale);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i+1], b = d[i+2];
      let v = (0.299*r + 0.587*g + 0.114*b);
      v = (v - 128) * 1.25 + 128;
      const t = v > 165 ? 255 : (v < 80 ? 0 : v);
      d[i] = d[i+1] = d[i+2] = t;
      d[i+3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function setProgress(pct) {
  const v = Math.max(0, Math.min(100, Math.round(pct)));
  ocrProgressWrap.setAttribute("aria-hidden", "false");
  ocrProgressText.textContent = v + "%";
  ocrProgressFill.style.width = v + "%";
}

function resetProgress() {
  ocrProgressWrap.setAttribute("aria-hidden", "true");
  ocrProgressText.textContent = "0%";
  ocrProgressFill.style.width = "0%";
}

function getLinesFromTesseract(data) {
  if (data?.lines?.length) {
    return data.lines.map(l => (l.text || "").trim()).filter(Boolean);
  }
  const txt = (data?.text || "").trim();
  return txt ? txt.split(/\r?\n/).map(x=>x.trim()).filter(Boolean) : [];
}

function extractFromLines(lines) {
  const out = [];
  for (const line of lines) {
    const item = extractCodeAndName(line);
    if (item) out.push(item);
  }
  return out;
}

function addExtractedRows(extracted) {
  if (!extracted.length) return;
  const newRows = extracted.map(x => ({ id: uid(), code: x.code, name: x.name, loc: "لوس" }));
  const seen = new Set(rows.map(r => `${r.code}::${r.name}`));
  for (const r of newRows) {
    const k = `${r.code}::${r.name}`;
    if (!seen.has(k)) {
      rows.push(r);
      seen.add(k);
    }
  }
}

runOcrBtn.addEventListener("click", async () => {
  if (!selectedImageFile) {
    alert("ارفع صورة أولاً.");
    return;
  }

  runOcrBtn.disabled = true;
  runOcrBtn.textContent = "جارٍ OCR...";
  setProgress(0);

  try {
    const canvas = await preprocessImageToCanvas(selectedImageFile);

    const result = await Tesseract.recognize(canvas, "ara+eng", {
      logger: (m) => {
        if (m?.status === "recognizing text" && typeof m.progress === "number") {
          setProgress(m.progress * 100);
        }
      }
    });

    const text = (result?.data?.text || "").trim();
    ocrRaw.value = text;

    const lines = getLinesFromTesseract(result?.data);
    const extracted = extractFromLines(lines);

    addExtractedRows(extracted);
    renderRows();
    setProgress(100);

    if (!extracted.length) {
      alert("OCR اشتغل لكن ما قدرنا نطلع (اسم+كود). جرّب قص القائمة فقط أو صورة أوضح.");
    }
  } catch (err) {
    console.error(err);
    alert("صار خطأ في OCR. جرّب صورة أوضح/أقرب للقائمة.");
  } finally {
    runOcrBtn.disabled = false;
    runOcrBtn.textContent = "تشغيل OCR";
    setTimeout(() => resetProgress(), 1200);
  }
});

/* ========= أحداث عامة ========= */
addRowBtn.addEventListener("click", () => openModal("add"));

modalClose.addEventListener("click", closeModal);
modalOverlay.addEventListener("click", (e) => {
  if (e.target === modalOverlay) closeModal();
});
modalSave.addEventListener("click", saveModal);
modalDelete.addEventListener("click", deleteModal);

rowsTbody.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const tr = e.target.closest("tr");
  if (!tr) return;

  const id = tr.getAttribute("data-id");
  const row = rows.find(r => r.id === id);
  if (!row) return;

  const action = btn.getAttribute("data-action");
  if (action === "edit") openModal("edit", row);
  else if (action === "dup") { rows.unshift({ ...row, id: uid() }); renderRows(); }
});

copyBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(finalText.value || "");
    copyBtn.textContent = "تم النسخ ✅";
    setTimeout(() => (copyBtn.textContent = "نسخ للحافظة"), 900);
  } catch {
    alert("ما قدرت أنسخ. جرّب من المتصفح صلاحيات النسخ.");
  }
});

clearAllBtn.addEventListener("click", () => {
  if (!confirm("متأكد تبغى مسح كل البيانات؟")) return;
  rows = [];
  receiverName.value = "";
  receiverCode.value = "";
  deputyName.value = "";
  deputyCode.value = "";
  notesEl.value = "";
  ocrRaw.value = "";
  renderRows();
});

[receiverName, receiverCode, deputyName, deputyCode, notesEl].forEach(el => {
  el.addEventListener("input", () => rebuildFinalText());
});

/* ========= تشغيل أولي ========= */
resetProgress();
renderRows();
