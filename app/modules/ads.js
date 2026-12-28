// Module "ads": the AI ads service - client files and status tracking. Admin only (RLS + security-definer RPCs, SQL 023).
import { esc, safeUrl, fmtDT, useStyle, toast, errText, ok } from "../lib.js";

const ST = [
  ["new", "لسه ما تواصلنا"], ["sample_ready", "العينة جاهزة"], ["contacted", "تواصلنا معه"], ["accepted", "قبل العرض"],
  ["delivered", "أخذ الإعلان وما نشره"], ["published", "نشر الإعلان"], ["followed_up", "سألناه عن النتيجة"],
  ["wants_more", "بده فيديو جديد"], ["closed", "ما كمّل"],
];
const ST_LABEL = Object.fromEntries(ST);
const COUNTRY = { PS: "الضفة", JO: "الأردن", IL: "الداخل" };
const FOLLOW_DAYS = 7;

const CSS = `
.ad-list{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.ad-item a{display:block;background:var(--card);border:1px solid var(--line);border-radius:var(--radius);padding:14px 16px;text-decoration:none;color:inherit}
.ad-item h2{font-size:16.5px;margin:0 0 6px}
.ad-meta{display:flex;flex-wrap:wrap;gap:6px 12px;font-size:13px;color:var(--muted);align-items:center}
.ad-chip{display:inline-block;font-size:12px;font-weight:600;padding:3px 8px;border-radius:6px;background:var(--soft)}
.ad-chip.published,.ad-chip.wants_more{background:#E2F4EA;color:#145C33}
.ad-chip.contacted,.ad-chip.accepted,.ad-chip.sample_ready{background:#E7F7F4;color:var(--teal-ink)}
.ad-chip.delivered{background:#FBF1DC;color:#7A5605}
.ad-due{background:#FDE8E8;color:#9B1C1C}
.ad-box{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);padding:14px 16px;margin-bottom:10px}
.ad-box h2{font-size:15.5px;margin:0 0 8px}
.ad-box p{margin:6px 0;line-height:1.75;white-space:pre-wrap;overflow-wrap:anywhere}
.ad-box ul{margin:6px 0;padding-inline-start:20px;line-height:1.75}
.ad-imgs{display:flex;gap:8px;overflow-x:auto;padding-bottom:6px}
.ad-imgs figure{margin:0;flex:0 0 150px}
.ad-imgs img{width:150px;height:200px;object-fit:cover;border-radius:8px;border:1px solid var(--line)}
.ad-imgs figcaption{font-size:11.5px;color:var(--muted);text-align:center}
.ad-btns{display:flex;flex-wrap:wrap;gap:8px}
.ad-btns a{text-decoration:none}
.ad-note{width:100%;min-height:80px}
.ad-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:10px}
.ad-grid label{font-size:12.5px;color:var(--muted)}
.ad-grid input{width:100%}
@media (min-width:900px){ .ad-list{grid-template-columns:repeat(2,minmax(0,1fr))} }`;

let filter = "all";

function since(iso) {
  const h = Math.floor((Date.now() - new Date(iso).getTime()) / 36e5);
  if (h < 1) return "من أقل من ساعة";
  if (h < 24) return `من ${h} ساعة`;
  return `من ${Math.floor(h / 24)} يوم`;
}
const due = (r) => r.status === "published" && r.published_at && Date.now() - new Date(r.published_at) >= FOLLOW_DAYS * 864e5;
const chip = (r) => `<span class="ad-chip ${esc(r.status)}">${esc(ST_LABEL[r.status] || r.status)}</span>` +
  (r.status === "published" && r.published_at ? ` <span>${since(r.published_at)}</span>` : "") +
  (due(r) ? ` <span class="ad-chip ad-due">حان وقت تسأله</span>` : "");
const link = (url, label) => { const u = safeUrl(url); return u ? `<a class="btn-line" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>` : ""; };
const lines = (a) => Array.isArray(a) && a.length ? `<ul>${a.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "";
const box = (title, body) => body ? `<section class="ad-box"><h2>${esc(title)}</h2>${body}</section>` : "";
const para = (v) => v ? `<p>${esc(v)}</p>` : "";

function listHTML(ctx, rows) {
  const used = ST.filter(([s]) => rows.some((r) => r.status === s));
  if (filter !== "all" && !used.some(([s]) => s === filter)) filter = "all";
  const shown = rows.filter((r) => filter === "all" || r.status === filter);
  const nDue = rows.filter(due).length;
  return `<div class="page-head"><h1>مصنع الإعلانات</h1><div class="tally"><span><b>${rows.length}</b> عميل محتمل</span>${nDue ? `<span><b>${nDue}</b> بدهم متابعة</span>` : ""}</div></div>
    ${used.length > 1 ? `<div class="filters" role="group" aria-label="الحالة"><button class="fbtn" type="button" data-s="all" aria-pressed="${filter === "all"}">الكل</button>
      ${used.map(([s, l]) => `<button class="fbtn" type="button" data-s="${s}" aria-pressed="${filter === s}">${l} (${rows.filter((r) => r.status === s).length})</button>`).join("")}</div>` : ""}
    ${shown.length ? `<ul class="ad-list">${shown.map((r) => `<li class="ad-item"><a href="${ctx.base}/${encodeURIComponent(r.id)}">
      <h2>${esc(r.name)}</h2><div class="ad-meta">${chip(r)}<span>${esc(COUNTRY[r.country] || r.country)}</span><span>${esc(r.profile?.sells || "")}</span></div></a></li>`).join("")}</ul>`
      : `<div class="empty">ما في عملاء بعد.</div>`}`;
}

const METRIC = [["spend", "الصرف"], ["msgs", "الرسائل"], ["orders", "الطلبات"]];
const PHASE = [["before", "قبل (إعلانه القديم)"], ["after", "بعد (إعلاننا)"]];
const num = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 && v !== "" && v != null ? n : null; };
function costs(m) {
  const per = (a, b) => (num(a) != null && num(b) > 0 ? (num(a) / num(b)).toFixed(1) : null);
  return PHASE.map(([k, label]) => {
    const x = m?.[k] || {}, a = per(x.spend, x.msgs), b = per(x.spend, x.orders);
    return a || b ? `${label}: ${a ? "كلفة الرسالة " + a : ""}${a && b ? "، " : ""}${b ? "كلفة الطلب " + b : ""}` : null;
  }).filter(Boolean);
}
function metricsHTML(m) {
  return PHASE.map(([k, label]) => `<p><b>${label}</b></p><div class="ad-grid">${METRIC.map(([f, l]) =>
    `<label>${l}<input class="i ltr" type="number" min="0" step="any" inputmode="decimal" data-m="${k}.${f}" value="${esc(m?.[k]?.[f] ?? "")}"></label>`).join("")}</div>`).join("") +
    lines(costs(m)) + `<p class="muted small">نفس الميزانية والجمهور لمدة 7 أيام.</p><div class="row-btns"><button class="btn" type="button" id="adSaveM">حفظ الأرقام</button></div>`;
}

function docHTML(ctx, r, events) {
  if (!r) return `<a class="back" href="${ctx.base}">→ كل العملاء</a><div class="empty">هذا الملف غير موجود.</div>`;
  const p = r.profile || {};
  const wa = p.whatsapp && /^\d{9,15}$/.test(p.whatsapp) ? `https://wa.me/${p.whatsapp}?text=${encodeURIComponent(p.message || "")}` : "";
  const imgs = (r.images || []).filter((i) => /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(i.src))
    .map((i) => `<figure><img src="${i.src}" alt="${esc(i.cap || "")}" loading="lazy"><figcaption>${esc(i.cap || "")}</figcaption></figure>`).join("");
  return `<a class="back" href="${ctx.base}">→ كل العملاء</a>
    <div class="page-head"><h1>${esc(r.name)}</h1></div>
    <div class="ad-meta" style="margin-bottom:10px">${chip(r)}<span>${esc(COUNTRY[r.country])}${p.city ? " · " + esc(p.city) : ""}</span></div>
    ${box("غيّر الحالة", `<div class="filters" role="group" aria-label="الحالة">${ST.map(([s, l]) => `<button class="fbtn" type="button" data-set="${s}" aria-pressed="${r.status === s}">${l}</button>`).join("")}</div>`)}
    ${box("روابط", `<div class="ad-btns">${link(wa, "واتساب مع الرسالة")}${link(p.adlib, "إعلاناته")}${link(p.instagram, "إنستغرام")}${link(p.facebook, "فيسبوك")}${link(p.website, "الموقع")}</div>${para(p.contact_note)}`)}
    ${box("مين هو", para(p.about) + lines(p.products))}
    ${box("نشاطه على السوشيال", lines(p.activity))}
    ${box("إعلاناته", lines(p.ads) + para(p.verdict))}
    ${imgs ? box("صور من إعلاناته ومنشوراته", `<div class="ad-imgs">${imgs}</div>`) : ""}
    ${box("المنتج المقترح للعينة", para(p.product) + para(p.why) + para(p.careful))}
    ${box("فكرة الفيديو (10 إلى 15 ثانية)", lines(p.hooks) + para(p.video))}
    ${box("رسالة التواصل", para(p.message))}
    ${box("النتيجة: قبل وبعد", metricsHTML(r.metrics))}
    ${box("ملاحظاتي", `<textarea class="i ad-note" id="adNote">${esc(r.notes)}</textarea><div class="row-btns"><button class="btn" type="button" id="adSave">حفظ</button></div>`)}
    ${box("سجل الحالة", events.length ? `<ul>${events.map((e) => `<li>${esc(ST_LABEL[e.status] || e.status)} · ${esc(fmtDT(e.at))}</li>`).join("")}</ul>` : "<p>لسه ما في تغييرات.</p>")}`;
}

export async function mount(ctx) {
  useStyle("ads", CSS);
  const el = ctx.el;
  if (ctx.demo) { el.innerHTML = `<div class="empty">وضع التجربة: لا بيانات.</div>`; return; }
  const id = decodeURIComponent(ctx.path || "").replace(/\/+$/, "");

  const draw = async () => {
    if (id) {
      const [r, ev] = await Promise.all([
        ctx.sb.from("ads_clients").select("*").eq("id", id).maybeSingle(),
        ctx.sb.from("ads_events").select("status,at").eq("client_id", id).order("at", { ascending: false }).limit(30),
      ]);
      const row = ok(r), events = ok(ev) || [];
      if (ctx.isCurrent()) el.innerHTML = docHTML(ctx, row, events);
    } else {
      const rows = ok(await ctx.sb.from("ads_clients").select("id,sort,name,country,profile,status,status_at,published_at").order("sort")) || [];
      if (!ctx.isCurrent()) return;
      el.innerHTML = listHTML(ctx, rows);
      el.querySelectorAll("button[data-s]").forEach((b) => b.addEventListener("click", () => { filter = b.dataset.s; draw(); }));
      return;
    }
    el.querySelectorAll("button[data-set]").forEach((b) => b.addEventListener("click", async () => {
      try { ok(await ctx.sb.rpc("ads_set_status", { p_id: id, p_status: b.dataset.set })); toast("تم"); await draw(); }
      catch (e) { toast(errText(e)); }
    }));
    el.querySelector("#adSaveM")?.addEventListener("click", async () => {
      const m = {};
      el.querySelectorAll("input[data-m]").forEach((i) => {
        const [k, f] = i.dataset.m.split("."), v = num(i.value);
        if (v != null) (m[k] ||= {})[f] = v;
      });
      try { ok(await ctx.sb.rpc("ads_set_metrics", { p_id: id, p_metrics: m })); toast("انحفظ"); await draw(); }
      catch (e) { toast(errText(e)); }
    });
    el.querySelector("#adSave")?.addEventListener("click", async () => {
      try { ok(await ctx.sb.rpc("ads_set_notes", { p_id: id, p_notes: el.querySelector("#adNote").value })); toast("انحفظ"); }
      catch (e) { toast(errText(e)); }
    });
  };

  el.innerHTML = `<p class="muted">جارِ التحميل…</p>`;
  await draw();
}
