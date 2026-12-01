// Client questionnaire (flowpal-agency ops/forms/): flowpal.co/q/?f=<slug>&t=<token>
// Questions: ./forms/<slug>.json (built by ops/forms/build_form.py). Answers: rpc submit_client_form (anon key;
// the function checks the slug + token, nothing else is readable). A draft is kept in this browser until sent.
const SB_URL = "https://kltkjkraevxltmxfetng.supabase.co";
const SB_KEY = "sb_publishable_YOUiGYUqctqUkB63MIkVmw_raLYKQ6v";

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const p = new URLSearchParams(location.search);
const slug = (p.get("f") || "").toLowerCase();
const token = p.get("t") || "";
const main = $("#main");
const DKEY = "fp.q." + slug;

// Question types (ops/forms/build_form.py): radio, checkbox, short, long; "other" adds «غير ذلك» with a text box.
// UI text per form.lang ("ar" default, "en" sets LTR).
const L = {
  ar: { other: "غير ذلك", multi: "(فيكم تختاروا أكثر من وحدة)", otherPh: "اكتبوا شو", prog: (n, m) => `جاوبتوا ${n} من ${m}`, needOne: "جاوبوا على سؤال واحد على الأقل قبل الإرسال.", sending: "جارِ الإرسال…", send: "إرسال", wait: "استنوا دقيقة وجربوا مرة ثانية.", notFound: "الرابط مش صحيح أو مسكّر.", failed: "ما انبعتت الإجابات. جربوا كمان شوي.", doneT: "وصلتنا إجاباتكم، شكراً إلكم", note: "إجاباتكم بتنحفظ على هالجهاز أول بأول، فبتقدروا تكمّلوا بعدين من نفس الرابط." },
  en: { other: "Other", multi: "(choose all that apply)", otherPh: "Please specify", prog: (n, m) => `${n} of ${m} answered`, needOne: "Please answer at least one question before sending.", sending: "Sending…", send: "Send", wait: "Please wait a minute and try again.", notFound: "This link is not valid or has been closed.", failed: "Your answers were not sent. Please try again shortly.", doneT: "Thank you, we received your answers", note: "Your answers are saved on this device as you go, so you can finish later from the same link." },
};
let U = L.ar;
let OTHER = U.other;
// "table" type: q.cols [{k,l,t:short|long|num|sel,o?}], q.rows [{id,l,d?,ph?{k:text}}], q.head (first column title).
// The person can add rows and columns. State per table: {c:{"row|col":text}, xr:[{id,n}], xc:[{k,n}]}.
const T = {};
const tState = (v) => ({ c: (v && v.c) || {}, xr: (v && v.xr) || [], xc: (v && v.xc) || [], na: (v && v.na) || {} });
const TQ = {};
function cellHTML(q, r, col, ph) {
  const st = T[q.id], key = r + "|" + col.k, val = esc(st.c[key] || ""), a = `data-tq="${esc(q.id)}" data-cell="${esc(key)}" aria-label="${esc(col.l)}"`;
  const pl = ph ? ` placeholder="${esc(ph)}"` : "";
  if (col.t === "long") return `<textarea class="i" rows="2" maxlength="1500" ${a}${pl}>${val}</textarea>`;
  if (col.t === "sel") return `<select class="i" ${a}><option value=""></option>${col.o.map((o) => `<option ${st.c[key] === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
  return `<input class="i${col.t === "num" ? " num" : ""}" ${col.t === "num" ? 'inputmode="decimal"' : ""} maxlength="300" value="${val}" ${a}${pl}>`;
}
function tableHTML(q) {
  const st = T[q.id], cols = [...q.cols, ...st.xc.map((x) => ({ k: x.k, l: x.n, t: "short", x: 1 }))];
  const head = `<tr><th class="rh">${esc(q.head || "")}</th>${cols.map((c) => c.x ? `<th><input class="i hn" maxlength="60" placeholder="اسم العمود" value="${esc(c.l)}" data-tq="${esc(q.id)}" data-xc="${esc(c.k)}"></th>` : `<th>${esc(c.l)}</th>`).join("")}</tr>`;
  const rows = [...q.rows.map((r) => ({ ...r })), ...st.xr.map((x) => ({ id: x.id, l: x.n, x: 1 }))];
  const body = rows.map((r) => `<tr class="${st.na[r.id] ? "na" : ""}"><th class="rh">${r.x ? `<input class="i" maxlength="120" placeholder="اسم البند" value="${esc(r.l)}" data-tq="${esc(q.id)}" data-xr="${esc(r.id)}">` : `${esc(r.l)}${r.d ? `<small>${esc(r.d)}</small>` : ""}`}<label class="nab"><input type="checkbox" data-tq="${esc(q.id)}" data-na="${esc(r.id)}" ${st.na[r.id] ? "checked" : ""}> مش لازم</label></th>${cols.map((c) => `<td>${cellHTML(q, r.id, c, r.ph && r.ph[c.k])}</td>`).join("")}</tr>`).join("");
  return `<div class="tw"><table class="tt"><thead>${head}</thead><tbody>${body}</tbody></table></div>
    <div class="adds"><button type="button" class="add" data-add="row" data-tq="${esc(q.id)}">+ إضافة بند</button><button type="button" class="add" data-add="col" data-tq="${esc(q.id)}">+ إضافة عمود</button></div>`;
}
function syncT(f) {
  f.querySelectorAll("[data-tq]").forEach((el) => {
    const st = T[el.dataset.tq]; if (!st || el.tagName === "BUTTON") return;
    if (el.dataset.na) { if (el.checked) st.na[el.dataset.na] = true; else delete st.na[el.dataset.na]; el.closest("tr").classList.toggle("na", el.checked); }
    else if (el.dataset.xr) { const x = st.xr.find((y) => y.id === el.dataset.xr); if (x) x.n = el.value; }
    else if (el.dataset.xc) { const x = st.xc.find((y) => y.k === el.dataset.xc); if (x) x.n = el.value; }
    else if (el.dataset.cell) { if (el.value.trim()) st.c[el.dataset.cell] = el.value; else delete st.c[el.dataset.cell]; }
  });
}
const tFilled = (st) => Object.keys(st.c).length > 0 || Object.keys(st.na).length > 0 || st.xr.some((x) => x.n) || st.xc.some((x) => x.n);
function tText(q, st) {
  const cols = [...q.cols, ...st.xc.map((x) => ({ k: x.k, l: x.n || "عمود مضاف" }))];
  const rows = [...q.rows, ...st.xr.map((x) => ({ id: x.id, l: x.n || "بند مضاف" }))];
  return rows.map((r) => { const parts = cols.map((c) => { const v = (st.c[r.id + "|" + c.k] || "").trim(); return v ? `${c.l}: ${v}` : ""; }).filter(Boolean);
    if (st.na[r.id]) parts.unshift("مش لازم");
    return parts.length ? `${r.l} — ${parts.join("؛ ")}` : ""; }).filter(Boolean).join("\n");
}
function qHTML(q, sv) {
  const id = esc(q.id);
  if (q.type === "table") { TQ[q.id] = q; T[q.id] = T[q.id] || tState(sv && sv.v); return `<div class="q tq" data-q="${id}" data-t="table"><label>${esc(q.text)}</label>${q.hint ? `<p class="hint">${esc(q.hint)}</p>` : ""}<div class="tbox">${tableHTML(q)}</div></div>`; }
  sv = sv && typeof sv === "object" ? sv : { v: typeof sv === "string" ? sv : "" };
  if (q.type === "radio" || q.type === "checkbox") {
    const picked = new Set([].concat(sv.v || []));
    const opts = [...(q.options || []), ...(q.other ? [OTHER] : [])];
    const kind = q.type === "radio" ? "radio" : "checkbox";
    return `<fieldset class="q" data-q="${id}" data-t="${kind}"><legend>${esc(q.text)}${kind === "checkbox" ? ` <span class="hint">${U.multi}</span>` : ""}</legend>
      ${opts.map((o, i) => `<label class="opt"><input type="${kind}" name="${id}" value="${esc(o)}" ${picked.has(o) ? "checked" : ""}><span>${esc(o)}</span></label>`).join("")}
      ${q.other ? `<input class="i other ${picked.has(OTHER) ? "" : "hidden"}" type="text" name="${id}__other" maxlength="300" placeholder="${U.otherPh}" value="${esc(sv.o || "")}">` : ""}
    </fieldset>`;
  }
  if (q.type === "short") return `<div class="q" data-q="${id}" data-t="short"><label for="${id}">${esc(q.text)}</label><input class="i" type="text" id="${id}" name="${id}" maxlength="300" value="${esc(sv.v || "")}"></div>`;
  return `<div class="q" data-q="${id}" data-t="long"><label for="${id}">${esc(q.text)}</label><textarea class="i" id="${id}" name="${id}" maxlength="3000" rows="3">${esc(sv.v || "")}</textarea></div>`;
}
// Read one question: { v: string | string[], o?: other text }, or null if empty.
function readQ(f, q) {
  const box = f.querySelector(`[data-q="${q.id}"]`);
  const t = box.dataset.t;
  if (t === "table") { const st = T[q.id]; return st && tFilled(st) ? { v: JSON.parse(JSON.stringify(st)) } : null; }
  if (t === "radio" || t === "checkbox") {
    const vals = [...box.querySelectorAll("input[type=radio]:checked,input[type=checkbox]:checked")].map((x) => x.value);
    const oEl = box.querySelector("input.other");
    const o = oEl && vals.includes(OTHER) ? oEl.value.trim() : "";
    if (!vals.length) return null;
    return t === "radio" ? { v: vals[0], o } : { v: vals, o };
  }
  const v = box.querySelector(".i").value.trim();
  return v ? { v } : null;
}
function asText(r) {
  const list = [].concat(r.v).map((x) => (x === OTHER && r.o ? OTHER + ": " + r.o : x));
  return list.join("، ");
}

function fail(msg) { main.innerHTML = `<div class="msg">${esc(msg)}</div>`; }
const draft = { get() { try { return JSON.parse(localStorage.getItem(DKEY) || "{}"); } catch { return {}; } },
  set(v) { try { localStorage.setItem(DKEY, JSON.stringify(v)); } catch { /* private mode */ } },
  clear() { try { localStorage.removeItem(DKEY); } catch { /* ignore */ } } };

async function start() {
  if (!/^[a-z0-9-]{2,60}$/.test(slug) || token.length < 16) return fail("الرابط مش كامل. افتحوا الرابط زي ما وصلكم بالزبط.");
  let form;
  try {
    const r = await fetch(`./forms/${slug}.json`, { cache: "no-cache" });
    if (!r.ok) throw new Error(r.status);
    form = await r.json();
  } catch { return fail("ما قدرنا نفتح الاستبيان. تأكدوا من الرابط أو جربوا كمان شوي."); }
  document.title = form.title + " · FlowPal";
  if (form.wide) document.body.classList.add("wide");
  if (form.lang === "en") { U = L.en; OTHER = U.other; document.documentElement.lang = "en"; document.documentElement.dir = "ltr"; $("#send").textContent = U.send; }
  const saved = draft.get();
  const qs = form.sections.flatMap((s) => s.questions);
  main.innerHTML = `<h1>${esc(form.title)}</h1><p class="intro">${esc(form.intro)}</p>
    <p class="note">${esc(form.note || U.note)}</p>
    <form id="qform" novalidate>${form.sections.map((s) => `<section class="card"><h2><span class="n">${Number(s.n)}.</span>${esc(s.title)}</h2>
      ${s.questions.map((q) => qHTML(q, saved[q.id])).join("")}</section>`).join("")}
      <div class="err" id="err" role="alert"></div></form>`;
  $("#bar").classList.remove("hidden");
  const f = $("#qform");
  const prog = () => { const n = qs.filter((q) => readQ(f, q)).length; $("#prog").textContent = U.prog(n, qs.length); return n; };
  prog();
  const save = () => { syncT(f); const v = {}; for (const q of qs) { const r = readQ(f, q); if (r) v[q.id] = r; } draft.set(v); prog(); };
  f.addEventListener("input", save);
  f.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-add]"); if (!b) return;
    syncT(f); const q = TQ[b.dataset.tq], st = T[q.id], n = Date.now().toString(36);
    if (b.dataset.add === "row") st.xr.push({ id: "x" + n, n: "" }); else st.xc.push({ k: "x" + n, n: "" });
    b.closest(".q").querySelector(".tbox").innerHTML = tableHTML(q); save();
    const box = b.closest(".q") || document; const inp = [...f.querySelectorAll(`[data-tq="${q.id}"][data-${b.dataset.add === "row" ? "xr" : "xc"}]`)].pop(); if (inp) inp.focus();
  });
  f.addEventListener("change", (e) => {
    const box = e.target.closest("fieldset[data-q]");
    if (box) { const o = box.querySelector("input.other"); if (o) { const on = !!box.querySelector(`input[value="${OTHER}"]:checked`); o.classList.toggle("hidden", !on); if (on && e.target.value === OTHER) o.focus(); } }
    save();
  });
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!prog()) { $("#err").textContent = U.needOne; return; }
    const answers = {};
    for (const s of form.sections) for (const q of s.questions) {
      const r = readQ(f, q);
      if (r) answers[q.id] = q.type === "table" ? { section: s.title, q: q.text, a: tText(q, r.v), table: r.v } : { section: s.title, q: q.text, a: asText(r) };
    }
    const btn = $("#send"); btn.disabled = true; btn.textContent = U.sending; $("#err").textContent = "";
    try {
      const r = await fetch(`${SB_URL}/rest/v1/rpc/submit_client_form`, { method: "POST",
        headers: { "Content-Type": "application/json", apikey: SB_KEY, Authorization: "Bearer " + SB_KEY },
        body: JSON.stringify({ p_slug: slug, p_token: token, p_answers: answers, p_user_agent: navigator.userAgent }) });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        const m = String(j.message || "");
        throw new Error(m.includes("wait") ? U.wait : m.includes("not found") ? U.notFound : U.failed);
      }
      draft.clear();
      $("#bar").classList.add("hidden");
      main.innerHTML = `<div class="done"><div class="tick">✓</div><h1>${esc(U.doneT)}</h1>
        <p class="intro">${esc(form.done || "رح نقراها ونبلّش نجهّز التجربة على منتجاتكم، وبنتواصل معكم قريباً.")}</p></div>`;
      scrollTo(0, 0);
    } catch (err) { btn.disabled = false; btn.textContent = U.send; $("#err").textContent = err.message || "ما انبعتت الإجابات."; }
  });
}
start();
