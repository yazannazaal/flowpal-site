// Module "sara" (التواصل): Sara, the WhatsApp sales assistant, on the sales dashboard.
//   #/sara           analytics (conversations, replies, stops, stages, rejection reasons, per day, recent chats)
//   #/sara/human     human intervention: chats where Sara stopped, link to the WhatsApp chat, take over / give back / done,
//                    plus «سارة موقفة فيها»: chats paused by hand (hub_sara_paused_list, SQL 022) and pause-by-number
//   Any chat in the analytics drill-down can also be paused / given back (Yazan 2026-12-14).
//   #/sara/followups follow-up drafts for chats that went quiet (hub_sara_followups / hub_sara_followup_done, SQL 015)
//   #/sara/settings  Sara's style and extra options + «دروس سارة» (taught answers, SQL 016: hub_sara_teach / _lessons / _lesson_set)
// Data only through rpc hub_sara_overview / hub_sara_convs / hub_sara_handoffs / hub_sara_handoff_done / hub_sara_pause / hub_sara_paused_list /
// hub_sara_settings_get / hub_sara_settings_set (each checks hub_can('sara')). A stop also pushes a notification
// (013-sara.sql) that opens #/sara/human. ?demo: fake data in memory, nothing is saved.
import { $, esc, fmtDT, useStyle, ok, toast, errText, safeUrl, who } from "../lib.js";
import { rulesBox, RULES_CSS } from "../shared/pacing.js";

const CSS = `
.sa-sub{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px}
.sa-sub a{border:1px solid var(--line);background:var(--card);border-radius:999px;padding:6px 13px;font-size:14px;text-decoration:none;color:var(--ink);display:inline-flex;gap:6px;align-items:center}
.sa-teach-top{margin-inline-start:auto;padding:6px 14px;font-size:14px}
.sa-sub a[aria-current="page"]{background:var(--ink);color:#fff;border-color:var(--ink)}
.sa-badge{background:#D9534F;color:#fff;border-radius:999px;font:600 11px/1 var(--f-body);padding:3px 6px}
.sa-off{background:#FDECEA;color:#9B2C27;border-radius:8px;padding:10px 12px;margin-bottom:12px;font-size:14px}
.sa-kpis{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));margin-bottom:14px}
.sa-kpi{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);padding:12px 14px}
.sa-kpi b{display:block;font:700 26px/1.15 var(--f-head)}
.sa-kpi span{font-size:13px;color:var(--muted)}
.sa-kpi.warn b{color:#B3261E}
button.sa-kpi,a.sa-kpi{text-align:start;font:inherit;color:inherit;cursor:pointer;text-decoration:none;display:block}
.sa-kpi[aria-pressed="true"],.sa-bar[aria-pressed="true"]{outline:2px solid var(--teal)}
button.sa-bar{background:none;border:0;padding:3px 0;font:inherit;color:inherit;text-align:start;cursor:pointer;width:100%}
button.sa-bar:hover{background:var(--card)}
.sa-conv-h{display:flex;align-items:center;gap:8px;justify-content:space-between}
.sa-conv-h button{font-size:13px}
.sa-q{margin:6px 0 0;font-size:13px;color:var(--muted);white-space:pre-wrap;overflow-wrap:anywhere}
.sa-q b{color:inherit;font-weight:600}
.sa-grid{display:grid;gap:14px}
.sa-bars{display:grid;gap:8px}
.sa-bar{display:grid;grid-template-columns:110px 1fr 34px;gap:8px;align-items:center;font-size:13.5px}
.sa-bar i{display:block;height:10px;border-radius:5px;background:var(--teal);min-width:2px}
.sa-bar.r i{background:#C98B2B} .sa-bar.h i{background:#D9534F}
.sa-bar em{font-style:normal;text-align:end;color:var(--muted)}
.sa-days{display:flex;align-items:flex-end;gap:6px;height:120px;padding-top:6px;overflow-x:auto}
.sa-day{flex:1;min-width:26px;display:flex;flex-direction:column;align-items:center;gap:4px;font-size:11px;color:var(--muted)}
.sa-col{width:100%;display:flex;flex-direction:column-reverse;border-radius:4px;overflow:hidden;background:var(--soft)}
.sa-col .a{background:var(--teal)} .sa-col .b{background:#D9534F}
.sa-legend{display:flex;gap:14px;font-size:12.5px;color:var(--muted);margin-top:8px}
.sa-legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-inline-end:5px;vertical-align:-1px}
.sa-list{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.sa-list li{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 12px;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap}
.sa-list .meta{font-size:12.5px;color:var(--muted)}
.sa-wa{display:inline-flex;align-items:center;gap:6px;background:#1FAF5A;color:#fff!important;border-radius:999px;padding:7px 13px;font-size:14px;font-weight:600;text-decoration:none;white-space:nowrap}
.sa-wa.sm{padding:5px 10px;font-size:12.5px}
.sa-card{background:var(--card);border:1px solid var(--line);border-inline-start:4px solid #D9534F;border-radius:10px;padding:12px 14px;display:grid;gap:8px}
.sa-card.k-call{border-inline-start-color:#5B6CCF} .sa-card.k-addon{border-inline-start-color:#C98B2B} .sa-card.done{border-inline-start-color:var(--line);opacity:.85}
.sa-card h3{margin:0;font-size:16px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.sa-msg{background:var(--paper);border-radius:8px;padding:8px 10px;font-size:14px;white-space:pre-wrap;overflow-wrap:anywhere}
.sa-msg small{display:block;color:var(--muted);font-size:12px;margin-bottom:3px}
.sa-acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.sa-f{display:grid;gap:16px}
.sa-f fieldset{border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin:0;display:grid;gap:8px}
.sa-f legend{font-weight:600;padding:0 6px}
.sa-opt{display:flex;gap:8px;align-items:flex-start;font-size:14px;cursor:pointer}
.sa-opt input{margin-top:4px}
.sa-opt small{display:block;color:var(--muted)}
.sa-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.sa-switch{display:flex;gap:10px;align-items:center;font-weight:600}
.sa-fixed{font-size:13px;color:var(--muted);background:var(--soft);border-radius:8px;padding:8px 10px}
.sa-dlg{border:none;border-radius:14px;padding:18px;max-width:min(560px,94vw);width:100%;box-shadow:0 10px 40px #0004}
.sa-dlg::backdrop{background:#0E1F2699}
.sa-dlg form{display:grid;gap:10px}
.sa-dlg textarea{min-height:96px}
.sa-lessons{margin-top:18px}
.sa-les{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 12px;display:grid;gap:6px}
.sa-les.off{opacity:.6}
.sa-les q{font-size:13px;color:var(--muted);quotes:none}
.sa-acts .btn-line.sm{padding:5px 10px;font-size:12.5px}
.sa-pause-f{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0 10px}
.sa-pause-f input{max-width:220px;direction:ltr;text-align:start}
.sa-draft{background:var(--paper);border-radius:8px;padding:8px 10px;font-size:14px;white-space:pre-wrap}
@media (min-width:900px){.sa-grid{grid-template-columns:1fr 1fr}}`;

const STAGE = { replied: "بالحديث", asked_price: "سأل عن السعر", interested: "مهتم", rejected: "رفض", escalated: "محوّل لإنسان" };
const REASON = { price: "السعر", has_site: "عنده موقع", no_need: "مش محتاج", not_now: "مش هلأ", other: "سبب ثاني" };
const PRODUCT = { store: "متجر إلكتروني", employee: "موظف ذكي", none: "لسا ما تحدد" };
const KIND = { guard: "سارة مسكت ردها (فحص)", out_of_scope: "سؤال خارج صلاحيتها", call: "طلب اتصال", addon: "طلب إضافة للموظف الذكي", sara_off: "رسالة وسارة موقفة" };
const TONE = [["friendly", "ودّية وقريبة", "زي هلأ: لطيفة وبسيطة"], ["professional", "مهنية", "رسمية أكثر شوي، بدون مزح"], ["casual", "عفوية", "زي ما بنحكي مع صاحب، جمل قصيرة"]];
const LEN = [["short", "قصيرة", "جملة أو جملتين"], ["medium", "متوسطة", "لحد 4 جمل لما الموضوع بدو شرح"]];
const EMOJI = [["few", "قليل", "إيموجي وحدة أحياناً 🌷"], ["none", "بدون", "ولا إيموجي"]];
const PERIODS = [[1, "اليوم"], [7, "7 أيام"], [30, "30 يوم"]];
const HOURS = Array.from({ length: 24 }, (_, h) => h);
const hh = (h) => String(h).padStart(2, "0") + ":00";

const ui = { days: 7, sel: "" };
// what each clickable statistic filters on (same keys as the RPC hub_sara_convs)
function selFilter(sel) {
  const [g, k] = [sel.slice(0, sel.indexOf(":")), sel.slice(sel.indexOf(":") + 1)];
  if (g === "kpi") return k === "conversations" ? {} : { stage: k };
  if (g === "stage") return { stage: k };
  if (g === "reason") return { stage: "rejected", reason: k };
  if (g === "product") return { product: k };
  if (g === "kind") return { kind: k };
  return {};
}
function selTitle(sel) {
  const g = sel.slice(0, sel.indexOf(":")), k = sel.slice(sel.indexOf(":") + 1);
  if (g === "kpi") return k === "conversations" ? "كل المحادثات" : label(STAGE, k);
  if (g === "reason") return "رفضوا: " + label(REASON, k);
  if (g === "product") return "المنتج: " + label(PRODUCT, k);
  if (g === "kind") return "وقفت سارة: " + label(KIND, k);
  return label(STAGE, k);
}
function convCard(r) {
  const meta = [label(STAGE, r.stage), r.reason ? label(REASON, r.reason) : "", r.product && r.product !== "none" ? label(PRODUCT, r.product) : "", r.messages ? r.messages + " رسائل" : "", fmtDT(r.at)].filter(Boolean).map(esc).join(" · ");
  return `<li><div style="min-width:0"><b>${esc(r.name || "بدون اسم")}</b>${r.paused ? ` <span class="sa-badge" style="background:#C98B2B">سارة موقفة</span>` : ""}
    <div class="meta">${meta}</div>
    ${r.incoming ? `<p class="sa-q"><b>التاجر:</b> ${esc(r.incoming)}</p>` : ""}${r.reply ? `<p class="sa-q"><b>سارة:</b> ${esc(r.reply)}</p>` : ""}</div>
    <div class="sa-acts">${pauseBtn(r)}${waBtn(r.wa, true)}</div></li>`;
}
// stop Sara in one chat / give it back (sara_paused; the live workflow and the follow-ups skip paused numbers)
function pauseBtn(r, small = true) {
  if (!r.phone9) return "";
  return r.paused ? `<button class="btn-line${small ? " sm" : ""}" type="button" data-pause="0" data-p="${esc(r.phone9)}">رجّعيها لسارة</button>`
    : `<button class="btn-line${small ? " sm" : ""}" type="button" data-pause="1" data-p="${esc(r.phone9)}" data-c="${esc(r.conversation_id || "")}" data-n="${esc(r.name || "")}">وقّفي سارة هون</button>`;
}
async function doPause(store, b) {
  const on = b.dataset.pause === "1";
  if (on && !confirm("سارة ما رح ترد ولا تبعت متابعة بهالمحادثة لحد ما ترجّعيها. أكيد؟")) return false;
  await store.pause(b.dataset.p, on, b.dataset.c, b.dataset.n);
  toast(on ? "سارة ما رح ترد بهالمحادثة لحد ما ترجّعيها" : "رجعت لسارة");
  return true;
}

/* ---------- data ---------- */
let demo = null;
function demoStore() {
  if (demo) return demo;
  const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();
  const day = (d) => { const x = new Date(); x.setDate(x.getDate() - d); return x.toISOString().slice(0, 10); };
  const s = { enabled: true, tone: "friendly", reply_len: "short", emoji: "few", store_on: true, employee_on: true, quiet_from: 22, quiet_to: 7, notify_calls: true, extra: "", updated_at: ago(30), history: [] };
  const hand = [
    { id: 4, kind: "addon", addon: "بدو الموظف يرد على الفويسات", name: "ستايل تجريبي", incoming: "بيقدر يرد على الرسائل الصوتية؟", reply: "هاد إضافة، براجع الإدارة وبنقدّملك عرض سعر على النظام إن شاء الله", guard: null, stage: "interested", at: ago(0.1), wa: "https://wa.me/970590000006", phone9: "590000006", conversation_id: "c6", handled_at: null, paused: false },
    { id: 3, kind: "out_of_scope", name: "بوتيك تجريبي", incoming: "بدي خصم إذا أخدت المتجر والموظف مع بعض", reply: null, guard: null, stage: "escalated", at: ago(0.3), wa: "https://wa.me/970590000001", phone9: "590000001", conversation_id: "c3", handled_at: null, paused: false },
    { id: 2, kind: "call", name: "محل أزياء تجريبي", incoming: "ممكن حدا يتصل فيي بعد العصر؟", reply: "أكيد، رح يتواصل معك حدا من فريق المبيعات بأقرب وقت 🌷", guard: null, stage: "interested", at: ago(2), wa: "https://wa.me/970590000002", phone9: "590000002", conversation_id: "c2", handled_at: null, paused: false },
    { id: 1, kind: "guard", name: "إكسسوارات تجريبية", incoming: "كم سعر المتجر؟", reply: "المتجر بـ 999 شيكل", guard: "رقم مش من ملف المعرفة: 999", stage: "asked_price", at: ago(30), wa: "https://wa.me/970590000003", phone9: "590000003", conversation_id: "c1", handled_at: ago(26), handled_by: "dania", handled_note: "رديت عليه", paused: false },
  ];
  const paused = new Map();   // phone9 -> { name, conversation_id, at }
  const lessons = [{ id: 1, question: "عندكم توصيل؟", answer: "التوصيل بيكون من المحل نفسه، إحنا بنعمل الموقع والطلبات بس.", product: null, by: "dania", at: ago(40), active: true }];
  const fups = [{ conversation_id: "f1", name: "متجر تجريبي", phone9: "590000007", product: "employee", due: ago(-1), overdue: false, reason: "ما رد من يومين", next_step: "يسأل عن الديمو", draft: "مرحبا 🌷 بدي أتأكد إذا الديمو وصلك وإذا عندك أي سؤال؟", wa: "https://wa.me/970590000007?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7" }];
  demo = {
    async teach(id, answer, question) { const h = hand.find((x) => x.id === id); lessons.unshift({ id: Date.now(), question: question || h.incoming, answer, product: null, by: "dania", at: new Date().toISOString(), active: true }); await this.done(id, "علّمت سارة: " + answer.slice(0, 60)); },
    async lessonAdd(situation, answer, product) { lessons.unshift({ id: Date.now(), question: situation, answer, product: product || null, by: "dania", at: new Date().toISOString(), active: true }); },
    async lessons(active) { return lessons.filter((l) => l.active === active); },
    async lessonSet(id, active, answer) { const l = lessons.find((x) => x.id === id); if (active != null) l.active = active; if (answer) l.answer = answer; },
    async followups() { return fups.slice(); },
    async followupDone(conv) { const i = fups.findIndex((x) => x.conversation_id === conv); if (i >= 0) fups.splice(i, 1); },
    async overview(days) {
      const by_day = Array.from({ length: Math.min(days, 14) }, (_, i) => ({ day: day(Math.min(days, 14) - 1 - i), replies: 6 + ((i * 7) % 11), handoffs: i % 3, conversations: 4 + (i % 5) }));
      const sum = (k) => by_day.reduce((a, b) => a + b[k], 0);
      return { days, enabled: s.enabled, totals: { conversations: sum("conversations"), replies: sum("replies"), handoffs: sum("handoffs"), calls: 2, open: hand.filter((h) => !h.handled_at).length, interested: 5, asked_price: 7, rejected: 6, paused: paused.size },
        by_stage: { replied: 14, asked_price: 7, interested: 5, rejected: 6, escalated: 1 }, by_reason: { price: 2, has_site: 2, no_need: 1, not_now: 1 },
        by_product: { store: 15, employee: 11, none: 7 }, by_kind: { out_of_scope: 2, call: 2, addon: 1, guard: 1 }, by_day,
        recent: [
          { conversation_id: "c3", name: "بوتيك تجريبي", stage: "escalated", product: "store", at: ago(0.3), wa: "https://wa.me/970590000001", phone9: "590000001", paused: paused.has("590000001") },
          { conversation_id: "c4", name: "متجر ملابس تجريبي", stage: "asked_price", product: "employee", at: ago(1), wa: "https://wa.me/970590000004", phone9: "590000004", paused: false },
          { conversation_id: "c5", name: null, stage: "rejected", reason: "has_site", product: "store", at: ago(5), wa: "https://wa.me/970590000005", phone9: "590000005", paused: false }] };
    },
    async convs(days, f) {
      const rows = [
        { conversation_id: "c3", name: "بوتيك تجريبي", stage: "escalated", product: "store", kind: "out_of_scope", at: ago(0.3), wa: "https://wa.me/970590000001", phone9: "590000001", incoming: "بدي خصم إذا أخدت المتجر والموظف مع بعض", reply: null, messages: 3, paused: paused.has("590000001") },
        { conversation_id: "c4", name: "متجر ملابس تجريبي", stage: "asked_price", product: "employee", at: ago(1), wa: "https://wa.me/970590000004", phone9: "590000004", incoming: "كم السعر؟", reply: "بنحكيلك السعر بعد ما نفهم شو بدك بالضبط", messages: 4, paused: false },
        { conversation_id: "c5", name: null, stage: "rejected", reason: "has_site", product: "store", at: ago(5), wa: "https://wa.me/970590000005", phone9: "590000005", incoming: "عندي موقع وما بدي", reply: "تمام، شكرا إلك", messages: 2, paused: false },
        { conversation_id: "c6", name: "إكسسوارات تجريبية", stage: "rejected", reason: "price", product: "employee", at: ago(26), wa: "https://wa.me/970590000006", phone9: "590000006", incoming: "غالي", reply: "فهمت عليك", messages: 5, paused: false }];
      return rows.filter((r) => (!f.stage || r.stage === f.stage) && (!f.reason || r.reason === f.reason) && (!f.product || r.product === f.product) && (!f.kind || r.kind === f.kind));
    },
    async handoffs(open) { return hand.filter((h) => !!h.handled_at !== open).map((h) => ({ ...h, paused: paused.has(h.phone9) })); },
    async done(id, note) { const h = hand.find((x) => x.id === id); hand.filter((x) => x.conversation_id === h.conversation_id && !x.handled_at).forEach((x) => { x.handled_at = new Date().toISOString(); x.handled_by = "dania"; x.handled_note = note || null; }); },
    async pause(phone9, on, conv, name) {
      const p9 = String(phone9 || "").replace(/\D/g, "").slice(-9);
      if (p9.length !== 9) throw new Error("invalid phone");
      on ? paused.set(p9, { name: name || null, conversation_id: conv || null, at: new Date().toISOString() }) : paused.delete(p9);
    },
    async pausedList() { return [...paused].map(([phone9, x]) => ({ phone9, ...x, by: "dania", wa: "https://wa.me/970" + phone9 })).reverse(); },
    async settings() { return { ...s }; },
    async save(p) {
      const n = { ...s, ...p };
      if (!n.store_on && !n.employee_on) throw new Error("لازم منتج واحد على الأقل");
      Object.assign(s, n, { updated_at: new Date().toISOString(), updated_by: "dania" }); s.history = [{ by: "dania", at: s.updated_at }, ...s.history].slice(0, 5);
      return { ...s };
    },
  };
  return demo;
}
function liveStore(sb) {
  return {
    overview: async (days) => ok(await sb.rpc("hub_sara_overview", { p_days: days })),
    convs: async (days, f) => (ok(await sb.rpc("hub_sara_convs", { p_days: days, p_filter: f || {}, p_limit: 100 }))) || [],
    handoffs: async (open) => ok(await sb.rpc("hub_sara_handoffs", { p_open: open, p_limit: 50 })) || [],
    done: async (id, note) => ok(await sb.rpc("hub_sara_handoff_done", { p_id: id, p_note: note || null })),
    pause: async (phone9, on, conv, name) => ok(await sb.rpc("hub_sara_pause", { p_phone: phone9, p_on: on, p_conversation: conv || null, p_name: name || null })),
    pausedList: async () => ok(await sb.rpc("hub_sara_paused_list")) || [],
    settings: async () => ok(await sb.rpc("hub_sara_settings_get")),
    save: async (p) => ok(await sb.rpc("hub_sara_settings_set", { p })),
    teach: async (id, answer, question) => ok(await sb.rpc("hub_sara_teach", { p_event: id, p_answer: answer, p_question: question || null })),
    lessonAdd: async (situation, answer, product) => ok(await sb.rpc("hub_sara_lesson_add", { p_situation: situation, p_answer: answer, p_product: product || null })),
    lessons: async (active) => ok(await sb.rpc("hub_sara_lessons", { p_active: active })) || [],
    lessonSet: async (id, active, answer) => ok(await sb.rpc("hub_sara_lesson_set", { p_id: id, p_active: active, p_answer: answer || null })),
    followups: async () => ok(await sb.rpc("hub_sara_followups", { p_days: 2 })) || [],
    followupDone: async (conv, status) => ok(await sb.rpc("hub_sara_followup_done", { p_conv: conv, p_status: status || "sent" })),
  };
}

/* ---------- shared bits ---------- */
const waBtn = (url, small) => {
  const u = url && safeUrl(url);
  return u ? `<a class="sa-wa${small ? " sm" : ""}" href="${esc(u)}" target="_blank" rel="noopener noreferrer">
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7a2.8 2.8 0 0 0 1.8-1.3 2.3 2.3 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3z"/></svg>
    افتحي المحادثة على واتساب</a>` : `<span class="muted small">الرقم مش محفوظ</span>`;
};
const label = (map, k) => map[k] || k || "—";

function subNav(ctx, cur, open) {
  return `<nav class="sa-sub" aria-label="أقسام التواصل">
    <a href="${ctx.base}" ${cur === "" ? 'aria-current="page"' : ""}>التحليلات</a>
    <a href="${ctx.base}/human" ${cur === "human" ? 'aria-current="page"' : ""}>التدخل البشري${open ? ` <span class="sa-badge">${open}</span>` : ""}</a>
    <a href="${ctx.base}/followups" ${cur === "followups" ? 'aria-current="page"' : ""}>المتابعات</a>
    <a href="${ctx.base}/settings" ${cur === "settings" ? 'aria-current="page"' : ""}>إعدادات سارة</a>
    <button class="btn sa-teach-top" type="button" data-teach-new>＋ علّمي سارة</button></nav>
    ${rulesBox(cur === "")}`;   // safe-contact rules (Yazan 2026-12-17), open on the analytics page
}

function bars(obj, map, cls = "", key = "") {
  const rows = Object.entries(obj || {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  if (!rows.length) return `<p class="empty">لسا ما في بيانات</p>`;
  const max = Math.max(...rows.map(([, n]) => n));
  return `<div class="sa-bars">${rows.map(([k, n]) => `<${key ? `button type="button" data-sel="${key}:${esc(k)}" aria-pressed="${ui.sel === key + ":" + k}"` : "div"} class="sa-bar ${cls}"><span>${esc(label(map, k))}</span><i style="width:${Math.round((n / max) * 100)}%"></i><em>${n}</em></${key ? "button" : "div"}>`).join("")}</div>`;
}

/* ---------- analytics ---------- */
async function viewOverview(ctx, store) {
  const d = await store.overview(ui.days);
  if (!ctx.isCurrent()) return;
  const t = d.totals || {};
  const pct = (a, b) => (b ? Math.round((a / b) * 100) + "%" : "—");
  const days = d.by_day || [];
  const maxDay = Math.max(1, ...days.map((x) => x.replies + x.handoffs));
  const dLbl = new Intl.DateTimeFormat("ar-u-nu-latn", { day: "numeric", month: "numeric", timeZone: "UTC" });
  ctx.el.innerHTML = `${subNav(ctx, "", t.open)}
    ${d.enabled === false ? `<div class="sa-off">سارة موقفة هلأ: ما بترد على حدا، وكل رسالة جديدة بتوصلك بالتدخل البشري. شغّليها من <a href="${ctx.base}/settings">الإعدادات</a>.</div>` : ""}
    <div class="page-head"><h1>تواصل سارة</h1>
      <div class="filters" role="group" aria-label="الفترة">${PERIODS.map(([n, l]) => `<button class="fbtn" type="button" data-days="${n}" aria-pressed="${ui.days === n}">${l}</button>`).join("")}</div></div>
    <div class="sa-kpis">
      ${[["conversations", t.conversations ?? 0, "محادثة ردّت فيها سارة"], ["", t.replies ?? 0, "رد انبعت"], ["interested", t.interested ?? 0, `مهتم (${pct(t.interested, t.conversations)})`], ["asked_price", t.asked_price ?? 0, "سأل عن السعر"], ["rejected", t.rejected ?? 0, "رفض"]]
        .map(([k, n, l]) => k ? `<button type="button" class="sa-kpi" data-sel="kpi:${k}" aria-pressed="${ui.sel === "kpi:" + k}"><b>${n}</b><span>${l}</span></button>` : `<div class="sa-kpi"><b>${n}</b><span>${l}</span></div>`).join("")}
      <a class="sa-kpi${t.open ? " warn" : ""}" href="#/sara/human"><b>${t.open ?? 0}</b><span>بستنّوا تدخّلك ›</span></a>
    </div>
    <section class="panel" id="saConvs" ${ui.sel ? "" : "hidden"} style="margin-bottom:14px" aria-live="polite"></section>
    <div class="sa-grid">
      <section class="panel"><h2>كل يوم</h2>
        ${days.length ? `<div class="sa-days">${days.map((x) => `<div class="sa-day" title="${x.replies} رد، ${x.handoffs} وقفة، ${x.conversations} محادثة">
            <div class="sa-col" style="height:${Math.max(4, Math.round(((x.replies + x.handoffs) / maxDay) * 96))}px">
              <span class="a" style="flex:${x.replies}"></span><span class="b" style="flex:${x.handoffs}"></span></div>
            <span>${dLbl.format(new Date(x.day + "T12:00:00Z"))}</span></div>`).join("")}</div>
          <div class="sa-legend"><span><i style="background:var(--teal)"></i>ردود</span><span><i style="background:#D9534F"></i>وقفات</span></div>` : `<p class="empty">ما في نشاط بهالفترة</p>`}
      </section>
      <section class="panel"><h2>وين وصلت المحادثات</h2>${bars(d.by_stage, STAGE, "", "stage")}</section>
      <section class="panel"><h2>ليش رفضوا</h2>${bars(d.by_reason, REASON, "r", "reason")}</section>
      <section class="panel"><h2>شو المنتج اللي انحكى عنه</h2>${bars(d.by_product, PRODUCT, "", "product")}
        <h2 style="margin-top:16px">ليش وقفت سارة</h2>${bars(d.by_kind, KIND, "h", "kind")}</section>
    </div>
    <section class="panel" style="margin-top:14px"><h2>آخر المحادثات</h2>
      ${(d.recent || []).length ? `<ul class="sa-list">${d.recent.map((r) => `<li><div><b>${esc(r.name || "بدون اسم")}</b>
          <div class="meta">${esc(label(STAGE, r.stage))}${r.reason ? " · " + esc(label(REASON, r.reason)) : ""}${r.product && r.product !== "none" ? " · " + esc(label(PRODUCT, r.product)) : ""} · ${esc(fmtDT(r.at))}${r.paused ? " · <b>إنتِ ماسكتها</b>" : ""}</div></div>
          ${waBtn(r.wa, true)}</li>`).join("")}</ul>` : `<p class="empty">لسا ما في محادثات بهالفترة</p>`}
    </section>`;
  const box = ctx.el.querySelector("#saConvs");
  const showConvs = async () => {
    ctx.el.querySelectorAll("[data-sel]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sel === ui.sel)));
    if (!ui.sel) { box.hidden = true; return; }
    box.hidden = false; box.innerHTML = `<p class="empty">بحمّل…</p>`;
    const sel = ui.sel;
    try {
      const rows = await store.convs(ui.days, selFilter(sel));
      if (!ctx.isCurrent() || ui.sel !== sel) return;
      box.innerHTML = `<div class="sa-conv-h"><h2 style="margin:0">${esc(selTitle(sel))} (${rows.length})</h2><button class="fbtn" type="button" data-close>سكّري</button></div>
        ${rows.length ? `<ul class="sa-list" style="margin-top:10px">${rows.map(convCard).join("")}</ul>` : `<p class="empty">ما في محادثات بهالفئة بهالفترة</p>`}`;
      box.querySelector("[data-close]").addEventListener("click", () => { ui.sel = ""; showConvs(); });
      box.querySelectorAll("[data-pause]").forEach((b) => b.addEventListener("click", async () => {
        b.disabled = true;
        try { if (await doPause(store, b)) await showConvs(); else b.disabled = false; } catch (x) { b.disabled = false; toast(errText(x)); }
      }));
      box.scrollIntoView({ block: "start", behavior: "smooth" });
    } catch (e) { box.innerHTML = `<p class="empty">${esc(errText(e))}</p>`; }
  };
  ctx.el.querySelectorAll("[data-sel]").forEach((b) => b.addEventListener("click", () => { ui.sel = ui.sel === b.dataset.sel ? "" : b.dataset.sel; showConvs(); }));
  if (ui.sel) showConvs();
  ctx.el.querySelectorAll("[data-days]").forEach((b) => b.addEventListener("click", () => { ui.days = +b.dataset.days; viewOverview(ctx, store).catch((e) => toast(errText(e))); }));
}

/* ---------- teach Sara (dialog lives on <body> so the 60 s refresh of the list never wipes what is being typed) ---------- */
function teachDialog(h, store, after) {
  const add = !h;   // no stop card = «علّمي سارة» from the page header: free situation + answer + product
  const d = document.createElement("dialog"); d.className = "sa-dlg"; d.setAttribute("aria-labelledby", "saTT");
  d.innerHTML = `<form method="dialog" novalidate><h2 id="saTT" style="margin:0">علّمي سارة</h2>
    <p class="muted small" style="margin:0">اكتبي الجواب الصح مرة وحدة، وسارة بتستعمله لما يجي نفس السؤال أو شي قريب منه. الجواب ما بيلغي القواعد الثابتة (السعر، بدون وعود).</p>
    <label class="f" for="saQ">${add ? "الحالة أو السؤال" : "السؤال (بتقدري تعدّليه)"}</label><textarea class="i" id="saQ" rows="2" maxlength="600" ${add ? 'placeholder="مثلاً: التاجر بسأل إذا بنعمل توصيل، أو بقول «بفكر وبرجعلك»"' : ""}>${esc(add ? "" : h.incoming || "")}</textarea>
    <label class="f" for="saA">${add ? "كيف تتصرف أو تجاوب" : "الجواب اللي بدك سارة تحكيه"}</label><textarea class="i" id="saA" rows="4" maxlength="800" placeholder="مثلاً: التوصيل بيكون من المحل نفسه..."></textarea>
    ${add ? `<label class="f" for="saP">لأي منتج</label><select class="i" id="saP"><option value="">الاثنين</option><option value="store">المتجر الإلكتروني</option><option value="employee">الموظف الذكي</option></select>` : ""}
    <div class="err" id="saTE" role="alert"></div>
    <div class="row-btns"><button class="btn" type="submit" id="saTS">احفظي الجواب</button><button class="btn-line" type="button" id="saTC">إلغاء</button></div></form>`;
  document.body.appendChild(d); d.showModal();
  const close = () => { d.close(); d.remove(); };
  d.querySelector("#saTC").onclick = close; d.addEventListener("cancel", () => d.remove());
  d.querySelector("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const q = d.querySelector("#saQ").value.trim(), a = d.querySelector("#saA").value.trim();
    if (!q || !a) { d.querySelector("#saTE").textContent = "اكتبي السؤال والجواب."; return; }
    d.querySelector("#saTS").disabled = true;
    try {
      if (add) { await store.lessonAdd(q, a, d.querySelector("#saP").value); close(); toast("تعلّمت سارة، وبتستعمله من الرسالة الجاية"); }
      else { await store.teach(h.id, a, q); close(); toast("تعلّمت سارة الجواب، وانحلّت الوقفة"); }
      await after();
    }
    catch (x) { d.querySelector("#saTE").textContent = errText(x); d.querySelector("#saTS").disabled = false; }
  });
}

/* ---------- follow-ups ---------- */
async function viewFollowups(ctx, store) {
  const [list, open] = await Promise.all([store.followups(), store.handoffs(true).catch(() => [])]);
  if (!ctx.isCurrent()) return;
  ctx.el.innerHTML = `${subNav(ctx, "followups", open.length)}
    <div class="page-head"><h1>المتابعات</h1><div class="tally"><span>بتستنّاكي <b>${list.length}</b></span></div></div>
    <p class="muted small" style="margin-top:-6px">تجار سكتوا بنص المحادثة. سارة جهّزت رسالة متابعة لكل واحد: اضغطي «افتحي واتساب» (الرسالة بتنفتح جاهزة)، وبعد ما تبعتيها اضغطي «انبعتت».</p>
    <div class="sa-grid">${list.length ? list.map((f) => `<article class="sa-card" style="border-inline-start-color:var(--teal)">
      <h3>${esc(f.name || "تاجر بدون اسم")} ${f.product ? `<span class="chip">${esc(label(PRODUCT, f.product === "ai_employee" ? "employee" : f.product === "online_store" ? "store" : f.product))}</span>` : ""}${f.overdue ? ` <span class="chip" style="background:#FDECEA;color:#9B2C27">متأخرة</span>` : ""}</h3>
      <span class="muted small">${esc(fmtDT(f.due))}${f.reason ? " · " + esc(f.reason) : ""}${f.next_step ? " · الخطوة الجاية: " + esc(f.next_step) : ""}</span>
      ${f.draft ? `<div class="sa-msg"><small>مسودة الرسالة</small>${esc(f.draft)}</div>` : ""}
      <div class="sa-acts">${waBtn(f.wa)}<button class="btn" type="button" data-fdone="${esc(f.conversation_id)}">انبعتت</button>
        <button class="btn-line" type="button" data-fcancel="${esc(f.conversation_id)}">ألغي</button></div></article>`).join("") : `<p class="empty">ما في متابعات اليوم 👌</p>`}</div>`;
  ctx.el.onclick = async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const conv = b.dataset.fdone || b.dataset.fcancel; if (!conv) return;
    b.disabled = true;
    try { await store.followupDone(conv, b.dataset.fdone ? "sent" : "cancelled"); toast("تمام"); await viewFollowups(ctx, store); }
    catch (x) { b.disabled = false; toast(errText(x)); }
  };
}

/* ---------- human intervention ---------- */
function card(h, open) {
  const held = h.kind === "guard" && h.reply;
  return `<article class="sa-card k-${esc(h.kind)}${open ? "" : " done"}" data-id="${h.id}">
    <h3>${esc(h.name || "تاجر بدون اسم")} <span class="chip">${esc(label(KIND, h.kind))}</span>${h.paused ? ` <span class="chip">إنتِ ماسكة المحادثة</span>` : ""}</h3>
    <span class="muted small">${esc(fmtDT(h.at))}${h.stage ? " · " + esc(label(STAGE, h.stage)) : ""}</span>
    ${h.addon ? `<div class="sa-msg"><small>الإضافة اللي طلبها (بدها عرض سعر من الإدارة)</small>${esc(h.addon)}</div>` : ""}
    ${h.incoming ? `<div class="sa-msg"><small>آخر رسالة من التاجر</small>${esc(h.incoming)}</div>` : ""}
    ${h.reply ? `<div class="sa-msg"><small>${held ? "رد سارة اللي ما انبعت" : "رد سارة"}</small>${esc(h.reply)}</div>` : ""}
    ${held && h.guard ? `<span class="muted small">ليش انمسك: ${esc(h.guard)}</span>` : ""}
    ${open ? `<div class="sa-acts">${waBtn(h.wa)}
        ${held ? `<button class="btn-line" type="button" data-copy="${h.id}">انسخي الرد</button>` : ""}
        ${h.phone9 ? (h.paused ? `<button class="btn-line" type="button" data-pause="0" data-p="${esc(h.phone9)}">رجّعيها لسارة</button>`
                              : `<button class="btn-line" type="button" data-pause="1" data-p="${esc(h.phone9)}" data-c="${esc(h.conversation_id || "")}" data-n="${esc(h.name || "")}">أنا بكمّل (وقّفي سارة هون)</button>`) : ""}
        ${h.incoming ? `<button class="btn-line" type="button" data-teach="${h.id}">علّمي سارة</button>` : ""}
        <button class="btn" type="button" data-done="${h.id}">تم</button></div>`
      : `<span class="muted small">انحلّت ${esc(fmtDT(h.handled_at))}${h.handled_by ? " · " + esc(who(h.handled_by)) : ""}${h.handled_note ? " · " + esc(h.handled_note) : ""}</span>
         <div class="sa-acts">${waBtn(h.wa, true)}${h.phone9 && h.paused ? `<button class="btn-line" type="button" data-pause="0" data-p="${esc(h.phone9)}">رجّعيها لسارة</button>` : ""}</div>`}
  </article>`;
}

async function viewHuman(ctx, store) {
  const [open, done, held] = await Promise.all([store.handoffs(true), store.handoffs(false), store.pausedList().catch(() => null)]);
  if (!ctx.isCurrent()) return;
  ctx.el.innerHTML = `${subNav(ctx, "human", open.length)}
    <div class="page-head"><h1>التدخل البشري</h1><div class="tally"><span>مفتوحة <b>${open.length}</b></span></div></div>
    <p class="muted small" style="margin-top:-6px">لما سارة توقف بمحادثة (سؤال خارج صلاحيتها، رد انمسك بالفحص، تاجر طلب اتصال، أو طلب إضافة للموظف الذكي) بيوصلك إشعار وبتظهر هون. افتحي المحادثة على واتساب، كمّلي مع التاجر، وبعدها اضغطي «تم».</p>
    <div class="sa-grid">${open.length ? open.map((h) => card(h, true)).join("") : `<p class="empty">ولا محادثة بتستنّاكي 👌</p>`}</div>
    ${held ? `<section class="panel" style="margin-top:16px"><h2>سارة موقفة فيها (${held.length})</h2>
      <p class="muted small" style="margin-top:0">محادثات إنتِ ماسكتها: سارة ما بترد فيها ولا بتبعت متابعة لحد ما تضغطي «رجّعيها لسارة».</p>
      <form class="sa-pause-f" id="saPauseF"><input class="i" name="phone" inputmode="tel" placeholder="رقم التاجر، مثلاً 0569108582" aria-label="رقم التاجر" required>
        <button class="btn" type="submit">وقّفي سارة لهالرقم</button></form>
      ${held.length ? `<ul class="sa-list">${held.map((r) => `<li><div style="min-width:0"><b>${esc(r.name || "بدون اسم")}</b> <span class="muted small" dir="ltr">…${esc(r.phone9.slice(-4))}</span>
          <div class="meta">وقّفها ${esc(who(r.by) || "—")} · ${esc(fmtDT(r.at))}${r.stage ? " · " + esc(label(STAGE, r.stage)) : ""}</div></div>
          <div class="sa-acts">${pauseBtn({ ...r, paused: true })}${waBtn(r.wa, true)}</div></li>`).join("")}</ul>` : `<p class="empty">سارة شغّالة بكل المحادثات</p>`}</section>` : ""}
    ${done.length ? `<details style="margin-top:16px"><summary class="muted">آخر اللي انحلّوا (${done.length})</summary><div class="sa-grid" style="margin-top:10px">${done.map((h) => card(h, false)).join("")}</div></details>` : ""}`;
  const all = [...open, ...done];
  const pf = ctx.el.querySelector("#saPauseF");
  if (pf) pf.onsubmit = async (e) => {
    e.preventDefault();
    const d = pf.phone.value.replace(/\D/g, "");
    if (d.length < 9) { toast("الرقم ناقص: اكتبي الرقم كامل"); return; }
    const btn = pf.querySelector("button"); btn.disabled = true;
    try { await store.pause(d, true); toast("سارة ما رح ترد على هالرقم لحد ما ترجّعيها"); await viewHuman(ctx, store); }
    catch (x) { btn.disabled = false; toast(errText(x)); }
  };
  ctx.el.onclick = async (e) => {
    const b = e.target.closest("button"); if (!b || b.type === "submit") return;
    try {
      if (b.dataset.copy) {
        const h = all.find((x) => String(x.id) === b.dataset.copy);
        await navigator.clipboard.writeText(h.reply || ""); toast("انسخ الرد");
        return;
      }
      if (b.dataset.teach) { teachDialog(all.find((x) => String(x.id) === b.dataset.teach), store, () => viewHuman(ctx, store)); return; }
      b.disabled = true;
      if (b.dataset.done) {
        const note = prompt("ملاحظة قصيرة (اختياري): شو صار؟", "");
        if (note === null) { b.disabled = false; return; }
        await store.done(+b.dataset.done, note.trim());
        toast("تمام، انحلّت");
      } else if (b.dataset.pause) {
        if (!(await doPause(store, b))) { b.disabled = false; return; }
      }
      await viewHuman(ctx, store);
    } catch (err) { b.disabled = false; toast(errText(err)); }
  };
}

/* ---------- settings ---------- */
const radios = (name, opts, cur) => opts.map(([v, t, h]) =>
  `<label class="sa-opt"><input type="radio" name="${name}" value="${v}" ${cur === v ? "checked" : ""}><span>${t}<small>${h}</small></span></label>`).join("");

async function viewSettings(ctx, store) {
  const s = await store.settings();
  if (!ctx.isCurrent()) return;
  const hours = (name, cur) => `<select class="i" name="${name}" style="width:auto">${HOURS.map((h) => `<option value="${h}" ${h === cur ? "selected" : ""}>${hh(h)}</option>`).join("")}</select>`;
  const last = (s.history || [])[0];
  ctx.el.innerHTML = `${subNav(ctx, "settings", 0)}
    <div class="page-head"><h1>إعدادات سارة</h1>${last ? `<span class="muted small">آخر تعديل: ${esc(who(last.by))} · ${esc(fmtDT(last.at))}</span>` : ""}</div>
    <form class="sa-f panel" id="saForm" novalidate>
      <fieldset><legend>تشغيل</legend>
        <label class="sa-switch"><input type="checkbox" name="enabled" ${s.enabled ? "checked" : ""}> سارة بترد على الرسائل</label>
        <span class="muted small">إذا وقّفتيها، ما بترد على حدا وكل رسالة جديدة بتوصلك إشعار بالتدخل البشري.</span></fieldset>
      <fieldset><legend>الأسلوب</legend>${radios("tone", TONE, s.tone)}</fieldset>
      <div class="sa-grid">
        <fieldset><legend>طول الرد</legend>${radios("reply_len", LEN, s.reply_len)}</fieldset>
        <fieldset><legend>الإيموجي</legend>${radios("emoji", EMOJI, s.emoji)}</fieldset>
      </div>
      <fieldset><legend>شو بتعرض</legend>
        <label class="sa-opt"><input type="checkbox" name="store_on" ${s.store_on ? "checked" : ""}><span>المتجر الإلكتروني</span></label>
        <label class="sa-opt"><input type="checkbox" name="employee_on" ${s.employee_on ? "checked" : ""}><span>الموظف الذكي</span></label></fieldset>
      <fieldset><legend>ساعات الهدوء</legend>
        <div class="sa-row">ما ترد من ${hours("quiet_from", s.quiet_from)} لـ ${hours("quiet_to", s.quiet_to)} <span class="muted small">(توقيت فلسطين)</span></div>
        <span class="muted small">الرسائل اللي بتيجي بهالوقت بترد عليها الصبح.</span></fieldset>
      <fieldset><legend>الإشعارات (على التطبيق)</legend>
        <label class="sa-opt"><input type="checkbox" name="notify_calls" ${s.notify_calls ? "checked" : ""}><span>إشعار لما تاجر يطلب اتصال<small>إشعار وقفة سارة بيوصل دايماً</small></span></label></fieldset>
      <fieldset><legend>توجيهات إضافية لسارة</legend>
        <textarea class="i" name="extra" rows="4" maxlength="800" placeholder="مثلاً: ما تستعملي كلمة «حبيبتي»، واسألي عن عدد الطلبات بالأسبوع">${esc(s.extra || "")}</textarea>
        <span class="muted small"><span id="saCount">${(s.extra || "").length}</span>/800</span></fieldset>
      <p class="sa-fixed">القواعد الثابتة ما بتتغير من هون: الأسعار من ملف المعرفة مع «الإدارة بتحدد السعر النهائي»، بدون وعود، ومجالنا الملابس والإكسسوارات.</p>
      <div class="err" id="saErr" role="alert"></div>
      <div class="sa-row"><button class="btn" type="submit" id="saSave">حفظ</button></div>
    </form>`;
  const box = document.createElement("section"); box.className = "sa-lessons panel";
  ctx.el.appendChild(box);
  const drawLessons = async () => {
    const [on, off] = await Promise.all([store.lessons(true), store.lessons(false)]);
    if (!ctx.isCurrent()) return;
    const one = (l) => `<div class="sa-les${l.active ? "" : " off"}"><q>${l.product ? `<span class="chip">${esc(label(PRODUCT, l.product))}</span> ` : ""}سؤال: ${esc(l.question)}</q><div>${esc(l.answer)}</div>
      <div class="sa-acts"><span class="muted small">${esc(who(l.by))} · ${esc(fmtDT(l.at))}</span>
      <button class="btn-line" type="button" data-les-edit="${l.id}" data-a="${esc(l.answer)}">تعديل</button>
      <button class="btn-line" type="button" data-les-toggle="${l.id}" data-on="${l.active ? 0 : 1}">${l.active ? "إيقاف" : "تفعيل"}</button></div></div>`;
    box.innerHTML = `<h2>دروس سارة</h2><p class="muted small" style="margin-top:-4px">أجوبة علّمتيها لسارة من «التدخل البشري». آخر 40 درس مفعّل بتشوفهم سارة.</p>
      <div class="sa-grid">${on.length ? on.map(one).join("") : `<p class="empty">لسا ما علّمتي سارة شي</p>`}</div>
      ${off.length ? `<details style="margin-top:12px"><summary class="muted">الدروس الموقوفة (${off.length})</summary><div class="sa-grid" style="margin-top:8px">${off.map(one).join("")}</div></details>` : ""}`;
  };
  box.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    try {
      if (b.dataset.lesToggle) await store.lessonSet(+b.dataset.lesToggle, b.dataset.on === "1", null);
      else if (b.dataset.lesEdit) { const a = prompt("عدّلي الجواب:", b.dataset.a); if (!a || !a.trim()) return; await store.lessonSet(+b.dataset.lesEdit, null, a.trim()); }
      else return;
      toast("تمام"); await drawLessons();
    } catch (x) { toast(errText(x)); }
  });
  drawLessons().catch((x) => { box.innerHTML = `<p class="err">${esc(errText(x))}</p><p class="muted small">إذا ما انشغّل 016-sara-lessons.sql لسا، هاد القسم بيظهر بعد تشغيله.</p>`; });
  const f = $("#saForm", ctx.el);
  f.extra.addEventListener("input", () => { $("#saCount", ctx.el).textContent = f.extra.value.length; });
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const val = (n) => (f.querySelector(`[name="${n}"]:checked`) || {}).value;
    const p = { enabled: f.enabled.checked, tone: val("tone"), reply_len: val("reply_len"), emoji: val("emoji"),
      store_on: f.store_on.checked, employee_on: f.employee_on.checked, quiet_from: +f.quiet_from.value, quiet_to: +f.quiet_to.value,
      notify_calls: f.notify_calls.checked, extra: f.extra.value.trim() };
    const err = $("#saErr", ctx.el);
    if (!p.store_on && !p.employee_on) { err.textContent = "اختاري منتج واحد على الأقل."; return; }
    if (!p.enabled && s.enabled && !confirm("أكيد بدك توقفي سارة؟ ما رح ترد على أي تاجر لحد ما ترجّعي تشغليها.")) return;
    err.textContent = ""; $("#saSave", ctx.el).disabled = true;
    try { await store.save(p); toast("انحفظت الإعدادات"); await viewSettings(ctx, store); }
    catch (x) { err.textContent = errText(x); $("#saSave", ctx.el).disabled = false; }
  });
}

/* ---------- mount ---------- */
export async function mount(ctx) {
  useStyle("sara", CSS + RULES_CSS);
  const store = ctx.demo ? demoStore() : liveStore(ctx.sb);
  const sub = (ctx.path || "").split("/")[0];
  ctx.el.addEventListener("click", (e) => {
    if (!e.target.closest("[data-teach-new]")) return;
    teachDialog(null, store, async () => { if (sub === "settings") await viewSettings(ctx, store); });
  });
  if (sub === "human") {
    await viewHuman(ctx, store);
    // the list is what Dania acts on: refresh it every minute while she is on it
    const t = setInterval(() => { if (!ctx.isCurrent()) return clearInterval(t); if (!document.hidden && !document.querySelector("dialog.sa-dlg[open]")) viewHuman(ctx, store).catch(() => {}); }, 60000);
  } else if (sub === "followups") await viewFollowups(ctx, store);
  else if (sub === "settings") await viewSettings(ctx, store);
  else await viewOverview(ctx, store);
}
