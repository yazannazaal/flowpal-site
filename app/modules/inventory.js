// Module "inventory" (المخزون): how full Reem's stock of stores is, a refill button, and the filters that define
// which customers we look for. Data only through rpc hub_inventory / hub_inventory_request / hub_inventory_save_criteria
// (hub_can('inventory')). No phone numbers, notes or prices ever reach this page.
import { $, esc, fmtDT, useStyle, ok, toast, errText } from "../lib.js";

const CSS = `
.iv-top{display:grid;gap:14px;margin-bottom:14px}
.iv-tank-wrap{display:flex;gap:18px;align-items:center;flex-wrap:wrap}
.iv-tank{position:relative;width:132px;height:176px;border:3px solid var(--ink);border-radius:18px 18px 28px 28px;background:var(--paper);overflow:hidden;flex:none}
.iv-fill{position:absolute;inset-inline:0;bottom:0;background:var(--teal);transition:height .6s ease,background .3s}
.iv-fill.low{background:#D9534F} .iv-fill.mid{background:#E0A526}
.iv-fill::before{content:"";position:absolute;inset-inline:0;top:-6px;height:12px;background:inherit;border-radius:50%;opacity:.85}
.iv-pct{position:absolute;inset:0;display:grid;place-items:center;font:700 28px/1 var(--f-head);color:var(--ink);text-shadow:0 0 6px #fff,0 0 2px #fff}
.iv-info{flex:1;min-width:220px}
.iv-big{font:700 30px/1.1 var(--f-head)} .iv-big small{font-size:15px;font-weight:500;color:var(--muted)}
.iv-legend{display:flex;flex-wrap:wrap;gap:6px 14px;margin:10px 0;font-size:13.5px;color:var(--muted)}
.iv-legend b{color:var(--ink)}
.iv-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}
.iv-pend{font-size:13.5px;background:#FBF1DC;color:#7A5605;border-radius:8px;padding:8px 10px;margin-top:10px}
.iv-grid{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}
.iv-prod{background:var(--paper);border-radius:10px;padding:10px 12px}
.iv-prod b{display:block;font:700 20px/1.2 var(--f-head)} .iv-prod span{font-size:12.5px;color:var(--muted)}
.iv-f{display:grid;gap:12px}
.iv-f label{display:grid;gap:4px;font-size:13.5px;font-weight:600}
.iv-f .row{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(160px,1fr))}
.iv-chk{display:flex!important;grid-template-columns:none;align-items:center;gap:8px;font-weight:500!important}
.iv-gov{display:flex;flex-wrap:wrap;gap:6px}
.iv-list{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:8px}
.iv-list li{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 12px}
.iv-list b{font-size:15px} .iv-meta{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
.iv-s-available{background:#E2F4EA;color:#145C33} .iv-s-held{background:#FBF1DC;color:#7A5605} .iv-s-used{background:var(--soft);color:var(--muted)}
.iv-s-review,.iv-s-rejected{background:var(--soft);color:var(--muted)}
@media (min-width:900px){.iv-top{grid-template-columns:1.2fr 1fr}.iv-list{grid-template-columns:repeat(2,minmax(0,1fr))}}`;

const PRODUCT = { ai: "موظف ذكي", store: "متجر إلكتروني" };
const PRODUCT_HINT = { ai: "متاجر عندها إعلانات ومراسلات (يطلبوا موظف ذكي)", store: "محلات على السوشال بدون موقع (يطلبوا متجر)" };
const STATE_ORDER = ["available", "held", "review", "rejected", "used", "all"];
const STATE = { available: "جاهز", held: "ناقص بيانات", used: "استُخدم", review: "مكرر محتمل", rejected: "مستبعد" };
const GOV = { Hebron: "الخليل", Nablus: "نابلس", "Ramallah & Al-Bireh": "رام الله والبيرة", Ramallah: "رام الله", Jenin: "جنين", Tulkarm: "طولكرم", Bethlehem: "بيت لحم", Qalqilya: "قلقيلية", Salfit: "سلفيت", Tubas: "طوباس", Jericho: "أريحا", Jerusalem: "القدس", "East Jerusalem": "القدس الشرقية", Haifa: "حيفا", Nazareth: "الناصرة", Acre: "عكا", Sakhnin: "سخنين", "Umm al-Fahm": "أم الفحم", Tayibe: "الطيبة", Yarka: "يركا", "Beit Jann": "بيت جن", Tamra: "طمرة", "Shefa-Amr": "شفاعمرو", "Kafr Qasim": "كفر قاسم", "Kafr Kanna": "كفر كنا", "Kafr Manda": "كفر مندا", "Baqa al-Gharbiyye": "باقة الغربية", Daburiyya: "دبورية", Iksal: "إكسال", Rameh: "الرامة" };
const REGION = { wb: "الضفة", inside: "الداخل" };
const gov = (g) => GOV[g] || g;
const VOL = { low: 1, mid: 2, high: 3 };
const VOL_T = { low: "قليل", mid: "متوسط", high: "عالي" };

const ui = { product: "all", state: "available", more: 60 };

function matches(it, c) {
  if (c.product && it.p !== c.product) return false;
  if (c.regions && c.regions.length && !c.regions.includes(it.rg || "wb")) return false;
  if (c.governorates && c.governorates.length && !c.governorates.includes(it.g || "")) return false;
  if (c.site === "yes" && !it.site) return false;
  if (c.site === "no" && it.site) return false;
  if (c.wa && !it.wa) return false;
  if (c.ads && !(it.ads > 0)) return false;
  if (c.volume && (VOL[it.v] || 0) < VOL[c.volume]) return false;
  return true;
}

function critSummary(c) {
  const out = [];
  if (c.regions && c.regions.length) out.push(c.regions.map((r) => REGION[r] || r).join(" + "));
  if (c.product) out.push(PRODUCT[c.product]);
  if (c.governorates && c.governorates.length) out.push(c.governorates.map(gov).join("، "));
  if (c.site === "yes") out.push("عنده موقع");
  if (c.site === "no") out.push("بدون موقع");
  if (c.wa) out.push("عنده واتساب");
  if (c.ads) out.push("عنده إعلانات");
  if (c.volume) out.push("رسائل " + VOL_T[c.volume] + " فأعلى");
  return out.length ? out.join(" · ") : "كل المتاجر (بدون شروط)";
}

async function load(ctx) {
  if (ctx.demo) {
    return { target: 150, criteria: {}, snapshot_at: new Date().toISOString(), pending: null, last_done: null, quota: { member: "dania", ai: 15, store: 15 }, items: [
      { k: "a", p: "ai", n: "متجر تجريبي", g: "Nablus", c: "ملابس", site: true, wa: true, ig: true, fb: true, ads: 12, v: "high", s: "available" },
      { k: "b", p: "store", n: "محل تجريبي", g: "Hebron", c: "هدايا", site: false, wa: true, ig: true, fb: false, ads: 0, v: null, s: "available" }] };
  }
  const d = ok(await ctx.sb.rpc("hub_inventory"));
  try { d.quota = ok(await ctx.sb.rpc("hub_quota_get")); } catch { d.quota = null; }
  return d;
}

export async function mount(ctx) {
  useStyle("inventory", CSS);
  const el = ctx.el;
  el.innerHTML = `<p class="muted">جارِ التحميل…</p>`;
  let data;
  try { data = await load(ctx); } catch (e) { el.innerHTML = `<div class="empty">${esc(errText(e))}</div>`; return; }
  if (!ctx.isCurrent()) return;
  let draft = JSON.parse(JSON.stringify(data.criteria || {}));
  let target = data.target || 150;
  let quota = data.quota ? { ai: data.quota.ai, store: data.quota.store } : null;
  const quotaSaved = () => (data.quota ? { ai: data.quota.ai, store: data.quota.store } : null);
  const govs = [...new Set(data.items.map((i) => i.g).filter(Boolean))].sort();

  const countBy = (items) => {
    const r = { available: 0, held: 0, used: 0, other: 0 };
    for (const i of items) r[i.s in r ? i.s : "other"]++;
    return r;
  };

  function draw() {
    const inCrit = data.items.filter((i) => matches(i, draft));
    const cnt = countBy(inCrit);
    const ready = cnt.available;
    const pct = Math.min(100, Math.round((ready / target) * 100));
    const lvl = pct < 30 ? "low" : pct < 70 ? "mid" : "ok";
    const perProduct = ["ai", "store"].map((p) => {
      const c = countBy(inCrit.filter((i) => i.p === p));
      return `<div class="iv-prod"><span>${PRODUCT[p]}</span><b>${c.available}</b><span>جاهز · ${c.held} ناقص بيانات · ${c.used} استُخدم</span><br><span class="muted">${PRODUCT_HINT[p]}</span></div>`;
    }).join("");

    const listAll = inCrit.filter((i) => (ui.product === "all" || i.p === ui.product) && (ui.state === "all" || i.s === ui.state));
    const shown = listAll.slice(0, ui.more);
    const dirty = JSON.stringify(draft) !== JSON.stringify(data.criteria || {}) || target !== data.target;
    const pend = data.pending;

    el.innerHTML = `
      <div class="page-head"><h1>المخزون</h1><div class="tally"><span>آخر تحديث: <b>${data.snapshot_at ? esc(fmtDT(data.snapshot_at)) : "—"}</b></span></div></div>
      <div class="iv-top">
        <section class="panel">
          <div class="iv-tank-wrap">
            <div class="iv-tank" role="img" aria-label="المخزون الجاهز ${pct}%"><div class="iv-fill ${lvl}" style="height:${pct}%"></div><div class="iv-pct">${pct}%</div></div>
            <div class="iv-info">
              <div class="iv-big">${ready} <small>متجر جاهز للتواصل من هدف ${target}</small></div>
              <div class="iv-legend"><span><b>${cnt.held}</b> ناقص بيانات</span><span><b>${cnt.used}</b> استُخدم</span></div>
              <p class="muted small" style="margin:0">المعايير الحالية: ${esc(critSummary(draft))}</p>
              ${data.note ? `<p class="muted small" style="margin:8px 0 0">${esc(data.note)}</p>` : ""}
              <div class="iv-actions">
                <button class="btn" type="button" id="ivReq" ${pend ? "disabled" : ""}>${pend ? "الطلب مفتوح" : "عبّي المخزون"}</button>
              </div>
              ${pend ? `<div class="iv-pend">تم الطلب (${esc(fmtDT(pend.at))}). ريم بتبدأ البحث بأول دورة تشغيل، وبتتحدّث الأرقام هون بعد ما تخلص. <button class="btn-line" type="button" id="ivCancel" style="margin-inline-start:8px">تراجع</button></div>`
                     : data.last_done ? `<p class="muted small" style="margin:10px 0 0">آخر تعبئة: ${esc(fmtDT(data.last_done.at))}${data.last_done.result ? " — " + esc(data.last_done.result) : ""}</p>` : ""}
            </div>
          </div>
        </section>
        <section class="panel"><h2 style="font-size:16px;margin:0 0 10px">شو عنا لكل منتج</h2><div class="iv-grid">${perProduct}</div>
          <p class="muted small" style="margin:10px 0 0">«جاهز» = راجعه عمر وبيطابق المعايير. «ناقص بيانات» = ريم بدها تكمل معلومة (مدينة، رقم...). «يحتاج مراجعة» = بدو قرار من يزن. «مستبعد» = ما بينطبق عليه المعايير. «استُخدم» = صار عند عمر ودانيا.</p></section>
      </div>

      ${quota ? `<section class="panel" style="margin-bottom:14px">
        <h2 style="font-size:16px;margin:0 0 6px">كم متجر بدك بالقائمة اليومية؟</h2>
        <p class="muted small" style="margin:0 0 10px">عمر ما بيبعت أكثر من العدد اللي بتحدده لكل منتج، وإذا المخزون أقل بيبعت المتوفر بس. حط 0 لو ما بدك هالمنتج اليوم.</p>
        <div class="iv-f"><div class="row">
          <label>موظف ذكي (متاجر عندها موقع)<input class="i" id="qAi" type="number" min="0" max="60" value="${quota.ai}"></label>
          <label>متجر إلكتروني (محلات بدون موقع)<input class="i" id="qStore" type="number" min="0" max="60" value="${quota.store}"></label>
        </div>
        <div class="iv-actions"><button class="btn" type="button" id="qSave" ${JSON.stringify(quota) !== JSON.stringify(quotaSaved()) ? "" : "disabled"}>حفظ العدد</button></div></div>
      </section>` : ""}
      <section class="panel" style="margin-bottom:14px">
        <h2 style="font-size:16px;margin:0 0 10px">مين نبحث عنه؟ (الفلاتر)</h2>
        <div class="iv-f">
          <div class="row">
            <label>المنتج<select class="i" id="fProd"><option value="">الكل</option><option value="ai">موظف ذكي</option><option value="store">متجر إلكتروني</option></select></label>
            <label>الموقع الإلكتروني<select class="i" id="fSite"><option value="any">مش مهم</option><option value="yes">لازم يكون عنده موقع</option><option value="no">بدون موقع</option></select></label>
            <label>حجم الرسائل<select class="i" id="fVol"><option value="">مش مهم</option><option value="low">قليل فأعلى</option><option value="mid">متوسط فأعلى</option><option value="high">عالي فقط</option></select></label>
            <label>هدف المخزون الجاهز<input class="i" id="fTarget" type="number" min="10" max="5000" value="${target}"></label>
          </div>
          <label class="iv-chk"><input type="checkbox" id="fWa" ${draft.wa ? "checked" : ""}> لازم يكون عنده رقم واتساب</label>
          <label class="iv-chk"><input type="checkbox" id="fAds" ${draft.ads ? "checked" : ""}> لازم يكون عنده إعلانات شغالة</label>
          <div><div class="small muted" style="margin-bottom:6px">المنطقة (بدون اختيار = الكل)</div>
            <div class="iv-gov" id="fReg">${Object.entries(REGION).map(([k, v]) => `<button class="fbtn" type="button" data-rg="${k}" aria-pressed="${(draft.regions || []).includes(k)}">${v}</button>`).join("")}</div></div>
          <div><div class="small muted" style="margin-bottom:6px">المحافظة أو البلد (بدون اختيار = كلها)</div>
            <div class="iv-gov" id="fGov">${govs.map((g) => `<button class="fbtn" type="button" data-g="${esc(g)}" aria-pressed="${(draft.governorates || []).includes(g)}">${esc(gov(g))}</button>`).join("")}</div></div>
          <div class="iv-actions">
            <button class="btn" type="button" id="ivSave" ${dirty ? "" : "disabled"}>حفظ كمعايير للبحث</button>
            <button class="btn-line" type="button" id="ivReset">مسح الفلاتر</button>
          </div>
          <p class="muted small" style="margin:0">الأرقام فوق بتتغير مباشرة مع الفلاتر. لما تحفظ، ريم بتبحث عن متاجر بنفس المعايير.</p>
        </div>
      </section>

      <div class="filters" role="group" aria-label="الحالة">
        ${STATE_ORDER.map((s) => `<button class="fbtn" type="button" data-st="${s}" aria-pressed="${ui.state === s}">${s === "all" ? "الكل" : STATE[s]}</button>`).join("")}
        <span style="flex:1"></span>
        ${["all", "ai", "store"].map((p) => `<button class="fbtn" type="button" data-pr="${p}" aria-pressed="${ui.product === p}">${p === "all" ? "كل المنتجات" : PRODUCT[p]}</button>`).join("")}
      </div>
      ${shown.length ? `<ul class="iv-list">${shown.map((i) => `<li><b>${esc(i.n)}</b>
        <div class="iv-meta"><span class="chip iv-s-${esc(i.s)}">${esc(STATE[i.s] || i.s)}</span><span class="chip">${esc(PRODUCT[i.p] || "")}</span>
        ${i.rg === "inside" ? `<span class="chip">الداخل</span>` : ""}${i.g ? `<span class="chip">${esc(gov(i.g))}</span>` : ""}${i.c ? `<span class="chip">${esc(i.c)}</span>` : ""}
        ${i.site ? `<span class="chip">موقع${i.pl ? " · " + esc(i.pl) : ""}</span>` : ""}${i.wa ? `<span class="chip">واتساب</span>` : ""}${i.ig ? `<span class="chip">إنستغرام</span>` : ""}${i.fb ? `<span class="chip">فيسبوك</span>` : ""}
        ${i.ads ? `<span class="chip">${i.ads} إعلان</span>` : ""}${i.v ? `<span class="chip">رسائل ${esc(VOL_T[i.v] || i.v)}</span>` : ""}</div>
        ${i.s === "review" && i.q ? `<p class="small" style="margin:6px 0 0"><b>السؤال:</b> ${esc(i.q)}</p>` : ""}${(i.s === "rejected" || i.s === "held") && i.why ? `<p class="small muted" style="margin:6px 0 0">${i.s === "rejected" ? "سبب الاستبعاد" : "الناقص"}: ${esc(i.why)}</p>` : ""}</li>`).join("")}</ul>
        ${listAll.length > shown.length ? `<p style="text-align:center"><button class="btn-line" type="button" id="ivMore">عرض أكثر (${listAll.length - shown.length})</button></p>` : ""}`
        : `<div class="empty">ما في متاجر بهالفلاتر.</div>`}`;

    $("#fProd", el).value = draft.product || "";
    $("#fSite", el).value = draft.site || "any";
    $("#fVol", el).value = draft.volume || "";
  }

  draw();

  el.addEventListener("change", (e) => {
    const t = e.target;
    if (t.id === "fProd") { if (t.value) draft.product = t.value; else delete draft.product; }
    else if (t.id === "fSite") { if (t.value !== "any") draft.site = t.value; else delete draft.site; }
    else if (t.id === "fVol") { if (t.value) draft.volume = t.value; else delete draft.volume; }
    else if (t.id === "fWa") { if (t.checked) draft.wa = true; else delete draft.wa; }
    else if (t.id === "fAds") { if (t.checked) draft.ads = true; else delete draft.ads; }
    else if (t.id === "qAi") { quota.ai = Math.max(0, Math.min(60, parseInt(t.value, 10) || 0)); }
    else if (t.id === "qStore") { quota.store = Math.max(0, Math.min(60, parseInt(t.value, 10) || 0)); }
    else if (t.id === "fTarget") { target = Math.max(10, Math.min(5000, parseInt(t.value, 10) || target)); }
    else return;
    draw();
  });

  el.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.rg) {
      const set = new Set(draft.regions || []);
      set.has(b.dataset.rg) ? set.delete(b.dataset.rg) : set.add(b.dataset.rg);
      if (set.size) draft.regions = [...set]; else delete draft.regions;
      draw();
    } else if (b.id === "qSave") {
      b.disabled = true;
      try {
        const r = ctx.demo ? { ai: quota.ai, store: quota.store } : ok(await ctx.sb.rpc("hub_quota_set", { p_ai: quota.ai, p_store: quota.store }));
        data.quota = { ...(data.quota || {}), ai: r.ai, store: r.store };
        toast("انحفظ العدد اليومي");
      } catch (err) { toast(errText(err)); }
      draw();
    } else if (b.dataset.g) {
      const set = new Set(draft.governorates || []);
      set.has(b.dataset.g) ? set.delete(b.dataset.g) : set.add(b.dataset.g);
      if (set.size) draft.governorates = [...set]; else delete draft.governorates;
      draw();
    } else if (b.dataset.st) { ui.state = b.dataset.st; ui.more = 60; draw(); }
    else if (b.dataset.pr) { ui.product = b.dataset.pr; ui.more = 60; draw(); }
    else if (b.id === "ivMore") { ui.more += 60; draw(); }
    else if (b.id === "ivReset") { draft = {}; draw(); }
    else if (b.id === "ivSave") {
      b.disabled = true;
      try {
        if (!ctx.demo) ok(await ctx.sb.rpc("hub_inventory_save_criteria", { p_criteria: draft, p_target: target }));
        data.criteria = JSON.parse(JSON.stringify(draft)); data.target = target;
        toast("انحفظت معايير البحث");
      } catch (err) { toast(errText(err)); }
      draw();
    } else if (b.id === "ivCancel") {
      b.disabled = true;
      try {
        if (!ctx.demo) ok(await ctx.sb.rpc("hub_inventory_cancel"));
        data.pending = null;
        toast("انلغى طلب التعبئة");
      } catch (err) { toast(errText(err)); }
      draw();
    } else if (b.id === "ivReq") {
      b.disabled = true;
      try {
        const r = ctx.demo ? { id: 1 } : ok(await ctx.sb.rpc("hub_inventory_request", { p_note: critSummary(data.criteria || {}) }));
        data.pending = { id: r.id, at: new Date().toISOString() };
        toast(r.already ? "في طلب مفتوح من قبل" : "انبعت الطلب لريم");
      } catch (err) { toast(errText(err)); }
      draw();
    }
  });
}
