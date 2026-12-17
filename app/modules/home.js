// Module "home": what to do today, on one page. Today's tasks (done button), companies to contact today and overdue
// per product (tap -> follow-ups), today's posts (tap -> calendar), latest updates, a summary per product.
// Data: rpc('hub_overview') only. It returns only the parts of the caller's roles (sales and/or content), so a
// content-only person gets the posts part and nothing about companies. Writes: rpc('hub_task_done') on her own tasks.
// ?demo: demo/hub-sales.js.
import { $, esc, toast, useStyle } from "../lib.js";
import * as P from "../shared/pipeline.js";
import * as PC from "../shared/pacing.js";

const TYPE = { post: "بوست", carousel: "كاروسيل", reel: "ريل", story: "ستوري", video: "فيديو", ad: "إعلان", other: "غير ذلك" };
const CSTATUS = { idea: "فكرة", in_progress: "قيد التجهيز", ready: "جاهز", scheduled: "مجدول", published: "منشور" };
const PLATFORM = { instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", linkedin: "LinkedIn", whatsapp: "واتساب", other: "غير ذلك" };
const EVENT = {
  lead_created: "شركة جديدة", lead_updated: "تعديل بيانات الشركة", status: "تغيير الحالة", note: "ملاحظة جديدة",
  contacted: "تواصل معهم", postponed: "تأجيل المتابعة", follow_up_set: "موعد متابعة", products: "تعديل المنتجات",
  task_done: "مهمة خلصت", client_claimed: "عميل جديد (بانتظار تأكيد الإدارة)",
};

const CSS = P.CSS + PC.RULES_CSS + `
.hm-head{margin-bottom:14px}
.hm-head h1{margin-bottom:2px}
.hm-due{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-bottom:14px}
.hm-due a{display:flex;flex-direction:column;gap:2px;background:var(--ink);color:var(--on-ink);border-radius:var(--radius);padding:12px 14px;text-decoration:none;min-width:0}
.hm-due a:hover{background:var(--ink-2)}
.hm-due .pn{font:600 14px/1.3 var(--f-head);color:#fff}
.hm-due .nums{display:flex;gap:14px;margin-top:6px}
.hm-due .nums b{display:block;font:700 26px/1.1 var(--f-head);color:#fff}
.hm-due .nums span{font-size:12px;color:var(--on-ink-2)}
.hm-due .nums .late b{color:#FFB4AE}
.hm-grid{display:grid;gap:12px}
.hm-grid .panel > h2{display:flex;align-items:baseline;gap:8px}
.hm-grid .panel > h2 .n{font:400 13px var(--f-body);color:var(--muted)}
.hm-list{list-style:none;margin:0;padding:0}
.hm-list > li{padding:10px 0;border-top:1px solid var(--soft)}
.hm-list > li:first-child{border-top:0;padding-top:2px}
.hm-task .top{display:flex;align-items:flex-start;gap:10px}
.hm-task .tt{flex:1;min-width:0}
.hm-task .tt b{display:block;font-weight:600}
.hm-task .tt a{font-size:14px}
.hm-task .meta{font-size:12.5px;color:var(--muted)}
.hm-task .hi{font-size:11.5px;font-weight:600;color:#A8322C;margin-inline-start:6px}
.hm-task .btn{padding:7px 12px;font-size:14px;flex:none}
.hm-task details{margin-top:6px;font-size:14px}
.hm-task summary{cursor:pointer;color:var(--teal-ink);font-size:13px}
.hm-task .msg{background:var(--soft);border-radius:8px;padding:8px 10px;margin-top:6px;white-space:pre-wrap;overflow-wrap:anywhere}
.hm-task .msg button{display:block;margin-top:6px;font-size:12px;padding:3px 9px}
.hm-post a{display:grid;grid-template-columns:52px 1fr;gap:10px;align-items:center;text-decoration:none;color:inherit}
.hm-post .hr{font:600 15px/1 var(--f-head);direction:ltr;text-align:center;background:var(--soft);border-radius:8px;padding:9px 0}
.hm-post .tl2{font-weight:600;line-height:1.4}
.hm-post .meta{font-size:12.5px;color:var(--muted)}
.hm-pend{display:block;background:#FBF1DC;color:#5E4204;border-radius:8px;padding:9px 12px;margin-bottom:8px;text-decoration:none;font-size:14px;font-weight:600}
.hm-upd a,.hm-upd > div{display:block;text-decoration:none;color:inherit}
.hm-upd .w{font-weight:600}
.hm-upd .meta{font-size:12.5px;color:var(--muted)}
.hm-upd .sum{font-size:13.5px;color:var(--ink-3);margin-top:2px;overflow-wrap:anywhere}
.hm-prod{display:grid;gap:10px}
.hm-prod .pc h3{font-size:15px;margin:0 0 6px;display:flex;justify-content:space-between;gap:8px}
.hm-prod .pc h3 span{font:400 13px var(--f-body);color:var(--muted)}
.hm-prod .row{display:flex;flex-wrap:wrap;gap:6px}
.hm-prod .row .pl-st b{font-weight:700;margin-inline-start:4px}
.hm-prod .pc + .pc{border-top:1px solid var(--soft);padding-top:10px}
.hm-dl .intro{white-space:pre-wrap;font-size:14px;color:var(--ink-3);margin:0 0 8px;overflow-wrap:anywhere}
.hm-dl .prog{font-size:13px;color:var(--muted);margin:0 0 6px}
.hm-dl li{display:flex;gap:10px;align-items:flex-start}
.hm-dl .no{flex:none;width:24px;height:24px;border-radius:50%;background:var(--soft);font:600 12px/24px var(--f-head);text-align:center}
.hm-dl .tx{flex:1;min-width:0}
.hm-dl .tx a,.hm-dl .tx b{font-weight:600}
.hm-dl .ln{display:block;font-size:13.5px;color:var(--ink-3);overflow-wrap:anywhere}
.hm-dl li.done .no{background:#E7F7F4;color:var(--teal-ink)}
.hm-dl .fu{display:inline-block;font-size:12px;font-weight:600;line-height:1;padding:5px 9px;border-radius:999px;margin-inline-end:6px;vertical-align:middle;background:#E7F7F4;color:var(--teal-ink)}
.hm-dl .fu.sara{background:#EFEAFB;color:#4B3A8C}
.hm-dl .wa{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.hm-dl .wa a{flex:1 1 130px;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:10px 12px;border-radius:10px;background:#1FAF5A;color:#fff;font-weight:600;font-size:15px;text-decoration:none}
.hm-dl .wa a:hover{background:#178F49}
.hm-dl .wa a:active{transform:translateY(1px)}
.hm-dl .wa svg{width:18px;height:18px;flex:none}
.hm-dl .wa.alt a{background:#fff;color:#178F49;border:1.5px solid #1FAF5A}.hm-dl .wag .wa a{min-height:40px}
.hm-dl .wag{display:grid;gap:2px}.hm-dl .pre{flex:0 0 100%;font:600 12px/1 var(--f-body);color:var(--muted);direction:ltr;text-align:start;margin-top:4px}.hm-dl .pre.alt{margin-top:8px}
.hm-dl .nowa{font-size:12.5px;color:var(--muted);margin-top:6px}
.hm-dl .auto{font-size:11px;font-weight:600;color:#4B3A8C;margin-inline-start:6px}
.hm-dl .ct{display:block;font-size:12.5px;color:var(--muted);margin-top:3px}
.hm-dl details.nt{margin-top:4px;font-size:13px}
.hm-dl details.nt summary{cursor:pointer;color:var(--teal-ink);font-size:12.5px}
.hm-dl details.nt div{background:var(--soft);border-radius:8px;padding:8px 10px;margin-top:4px;white-space:pre-wrap;overflow-wrap:anywhere}
@media (min-width:900px){ .hm-grid{grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);align-items:start} .hm-col{display:grid;gap:12px;align-content:start} }
@media (max-width:899px){ .hm-col{display:contents} }`;

function greet(name) {
  const h = Number(P.hourOf(new Date().toISOString()).slice(0, 2));
  const first = String(name || "").replace(/\(.*\)/, "").trim().split(/\s+/)[0] || "";
  return (h < 12 ? "صباح الخير" : "مساء الخير") + (first ? "، " + first : "");
}
function ago(iso) {
  const m = Math.round((Date.now() - new Date(iso)) / 6e4);
  if (!isFinite(m)) return "";
  if (m < 2) return "هلأ";
  if (m < 60) return `قبل ${m} دقيقة`;
  if (m < 1440) return `قبل ${Math.round(m / 60)} ساعة`;
  const d = Math.round(m / 1440);
  return d === 1 ? "مبارح" : d < 30 ? `قبل ${d} يوم` : P.when(iso);
}

function taskHTML(k, ctx, t) {
  const late = k.due_date < t;
  const co = k.lead_id && ctx.hasModule("companies") ? `<a href="#/companies/${Number(k.lead_id)}">${esc(k.business_name || "الشركة")}</a>` : esc(k.business_name || "");
  return `<li class="hm-task" data-task="${Number(k.id)}"><div class="top"><div class="tt">
      <b>${esc(k.title)}${k.priority === "high" ? `<span class="hi">مستعجلة</span>` : ""}</b>${co}
      <div class="meta">${k.goal ? "الهدف: " + esc(k.goal) + " · " : ""}<span class="pl-due ${late ? "late" : "now"}">${late ? esc(P.dueText(k.due_date, t)) : "اليوم"}</span></div>
      ${k.on_hold_reason ? `<div class="meta" style="color:#A8322C">لا تبعتي هلأ: بانتظار الإدارة (${esc(k.on_hold_reason)})</div>` : ""}
    </div><button class="btn" type="button" data-done="${Number(k.id)}">خلصت</button></div>
    ${k.suggested_message ? `<details><summary>الرسالة المقترحة</summary><div class="msg"><span>${esc(k.suggested_message)}</span><button class="btn-line" type="button" data-copy>نسخ</button></div></details>` : ""}
  </li>`;
}

function postHTML(c, ctx) {
  const inner = `<span class="hr">${esc(P.hourOf(c.scheduled_at))}</span><span><span class="tl2">${esc(c.title)}</span>
    <span class="meta" style="display:block">${esc(TYPE[c.content_type] || c.content_type)} · ${esc((c.platforms || []).map((p) => PLATFORM[p] || p).join("، "))} · ${esc(CSTATUS[c.status] || c.status)}</span></span>`;
  return `<li class="hm-post">${ctx.hasModule("content") ? `<a href="#/content/p/${encodeURIComponent(c.id)}">${inner}</a>` : `<div style="display:grid;grid-template-columns:52px 1fr;gap:10px">${inner}</div>`}</li>`;
}

function updHTML(u, ctx) {
  const who = u.actor ? P.who(u.actor) : (u.type === "omar" ? "عمر" : "");
  let what, sum = "";
  if (u.type === "omar") { what = "عمر: " + (P.OMAR_STAGE[u.stage] || u.stage); sum = u.summary || ""; }
  else {
    what = EVENT[u.kind] || "تحديث";
    if (u.kind === "status" && u.to) what += ": " + ((P.STATUS[u.to] || {}).t || u.to);
    if (who) what += " · " + who;
  }
  const body = `<span class="w">${esc(u.business_name || "")}</span><span class="meta" style="display:block">${esc(what)} · ${esc(ago(u.at))}</span>${sum ? `<div class="sum">${esc(sum.length > 140 ? sum.slice(0, 139) + "…" : sum)}</div>` : ""}`;
  return `<li class="hm-upd">${u.lead_id && ctx.hasModule("companies") ? `<a href="#/companies/${Number(u.lead_id)}">${body}</a>` : `<div>${body}</div>`}</li>`;
}

// First WhatsApp message to each shop on the list. Since 2026-12-17 (Yazan, after the 12-15 restriction) there is no
// generic «مرحبا / يعطيكم العافية» any more: each shop has Omar's own message (⟦msg=..⟧ in the line), and the sends are
// paced by shared/pacing.js (slots, gap between messages, daily cap). A shop without a message gets an empty chat to write in.
const WA_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 1.9s.8 2.2.9 2.4c.1.1 1.6 2.5 4 3.5 1.5.6 2 .7 2.8.6.4-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.5-.2z"/></svg>`;

// Pacing items for the list (one per row, same order): key, slot, whether it is already sent.
function paceItems(dl) {
  const parsed = dl.items.map((i) => PC.parseLine(i.line));
  const slots = PC.assignSlots(parsed);
  return dl.items.map((i, n) => {
    const lc = i.last_contacted_at ? Date.parse(i.last_contacted_at) : NaN;
    const lcToday = isFinite(lc) && P.today() === new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Hebron" }).format(new Date(lc));
    const st = i.status && i.status !== "new";
    return { key: String(i.lead_id || "n" + n), slot: slots[n], msg: parsed[n].msg, line: parsed[n].line, sent: !!(st || lcToday), sentAt: lcToday ? lc : null };
  });
}

// Omar's daily list (ops/hub/005-daily-list.sql): replaces the Telegram list from 2026-11-15.
function listPanel(ctx, dl, t, pc) {
  if (!dl || !Array.isArray(dl.items) || !dl.items.length) return "";
  const { p, its } = pc;
  const done = its.filter((x) => p.sentAt(x) !== null).length;
  const co = ctx.hasModule("companies");
  const dayTxt = dl.day === t ? "اليوم" : esc(P.longDay(dl.day));
  const st = p.state();
  const nxt = p.nextSlot();
  const status = !p.isToday ? "" : st.count >= PC.DAY_MAX ? `خلص الحد اليومي (${PC.DAY_MAX} رسالة). كمّلي بكرة.`
    : st.waitGap > 0 ? `الرسالة الجاية بعد ${st.waitGap} د.` : its.some((x) => !p.blocked(x)) ? "فيكِ تبعتي للمحل الجاي هلأ." : nxt ? `الدفعة الجاية الساعة ${PC.h12(nxt)}.` : "";
  let lastSlot = null;
  const rows = dl.items.map((i, n) => {
    const it = its[n];
    const head = it.slot !== lastSlot ? (lastSlot = it.slot, (() => {
      const inSlot = its.filter((x) => x.slot === it.slot);
      const sent = inSlot.filter((x) => p.sentAt(x) !== null).length;
      return `<li class="ct-slot${p.slotOpen(it.slot) ? " open" : ""}" aria-hidden="false">الدفعة الساعة ${esc(PC.h12(it.slot))} <span>${sent} من ${inSlot.length} انبعتت${p.slotOpen(it.slot) ? "" : " · لسا ما فتحت"}</span></li>`;
    })()) : "";
    const isSent = p.sentAt(it) !== null;
    const recent = isSent && p.sentAt(it) > Date.now() - 60000;   // keep the other prefix tappable for a minute
    const name = i.business_name || "";
    const title = i.lead_id && co ? `<a href="#/companies/${Number(i.lead_id)}">${esc(name || "الشركة")}</a>` : (name ? `<b>${esc(name)}</b>` : "");
    const stt = i.status && i.status !== "new";
    const chip = i.status ? ` <span class="pl-st ${esc((P.STATUS[i.status] || {}).c || "")}">${esc((P.STATUS[i.status] || {}).t || i.status)}</span>${stt && i.status_source === "omar" ? `<span class="auto" title="عبّاها عمر من المحادثة">تلقائي</span>` : ""}` : "";
    const ct = [i.last_contacted_at ? "آخر تواصل " + P.when(i.last_contacted_at) : "", i.next_follow_up ? "المتابعة: " + P.dueText(i.next_follow_up, t) : ""].filter(Boolean).join(" · ");
    const nb = i.last_note && i.last_note.body ? String(i.last_note.body) : "";
    const note = nb && !/^OWNER:/.test(nb) ? `<details class="nt"><summary>آخر ملاحظة${i.last_note.author ? " · " + esc(P.who(i.last_note.author)) : ""}</summary><div>${esc(nb)}</div></details>` : "";
    let line = it.line;
    const fm = line.match(/^\s*\[(متابعة\s+[^\]]+)\]\s*/);
    if (fm) line = line.slice(fm[0].length);
    const fu = fm ? `<span class="fu${/سارة/.test(fm[1]) ? " sara" : ""}">${esc(fm[1])}</span>` : "";
    const opts = P.waOptions(i.phone || P.phoneIn(it.line), [i.region, i.governorate, it.line].join(" "), i.wa_intl);
    const why = p.blocked(it);
    const lock = why ? " ct-locked" : "";
    const link = (intl) => it.msg
      ? `<a class="ct-send${lock}" data-k="${esc(it.key)}" href="${esc(P.waText(intl, it.msg))}" target="_blank" rel="noopener noreferrer">${WA_ICON}ابعتي رسالة عمر</a>`
      : `<a class="ct-send${lock}" data-k="${esc(it.key)}" href="${esc(P.waLink(intl))}" target="_blank" rel="noopener noreferrer">${WA_ICON}افتحي المحادثة</a>`;
    const wa = isSent && !recent ? "" : !opts.length ? `<span class="nowa">ما في رقم واتساب لهالمحل.</span>`
      : opts.length === 1 ? `<span class="wa">${link(opts[0].intl)}</span>`
      : `<span class="wag">${opts.map((o, k) => `<span class="wa${k ? " alt" : ""}"><b class="pre${k ? " alt" : ""}">+${o.prefix}</b>${link(o.intl)}</span>`).join("")}<span class="nowa">ما انفتحت المحادثة؟ جرّبي الرقم التاني خلال دقيقة (ما بينحسب رسالة تانية).</span></span>`;
    const msg = it.msg ? `<div class="ct-msg"><small>رسالة عمر لهالمحل</small>${esc(it.msg)}</div>` : (isSent ? "" : `<div class="ct-msg"><small>ما في رسالة مخصصة</small>اكتبي رسالة خاصة بهالمحل (شو ببيعوا + سؤال واحد). لا تبعتي «مرحبا» بس.</div>`);
    const lockTxt = !isSent && why ? `<div class="ct-lock">🔒 ${esc(why)}</div>` : "";
    const undo = isSent && !stt && p.isToday ? `<button class="btn-line small" type="button" data-unsend="${esc(it.key)}">ما انبعتت؟ رجّعيها</button>` : "";
    return head + `<li class="${isSent ? "done" : ""}"><span class="no">${isSent ? "✓" : n + 1}</span><span class="tx">${fu}${title}${chip}<span class="ln">${esc(line)}</span>${isSent && ct ? `<span class="ct">${esc(ct)}</span>` : ""}${note}${isSent ? "" : msg}${wa}${lockTxt}${undo}</span></li>`;
  }).join("");
  return `<section class="panel hm-dl"><h2>قائمة عمر ${dayTxt} <span class="n">${dl.items.length}</span></h2>
    ${PC.rulesBox(false)}
    ${dl.intro ? `<p class="intro">${esc(dl.intro)}</p>` : ""}
    <p class="prog">انبعت لـ ${done} من ${dl.items.length}. بعد أول رسالة، عمر بيعبّي الحالة والمتابعة والملاحظات تلقائياً من محادثة سارة.</p>
    ${status ? `<p class="ct-status" id="ctStatus">${esc(status)}</p>` : ""}
    <ol class="hm-list">${rows}</ol></section>`;
}

function render(ctx, d, dl, pc) {
  const t = d.today || P.today();
  const sales = Array.isArray(d.products);
  const content = Array.isArray(d.posts_today);
  const prods = sales ? d.products : [];
  const tasks = sales ? (d.tasks_today || []) : [];
  const fu = ctx.hasModule("followups");
  const due = sales ? `<div class="hm-due">${prods.map((p) => {
    const inner = `<span class="pn">${esc(p.label)}</span><span class="nums"><span><b>${Number(p.due_today) || 0}</b><span>للتواصل اليوم</span></span><span class="late"><b>${Number(p.overdue) || 0}</b><span>متأخرة</span></span></span>`;
    return fu ? `<a href="#/followups/${esc(p.product)}" data-prod="${esc(p.product)}">${inner}</a>` : `<a>${inner}</a>`;
  }).join("")}</div>` : "";

  const tasksPanel = sales ? `<section class="panel"><h2>مهامك اليوم <span class="n">${tasks.length}</span></h2>
    ${tasks.length ? `<ul class="hm-list" id="hmTasks">${tasks.map((k) => taskHTML(k, ctx, t)).join("")}</ul>` : `<div class="empty">ما في مهام إلك اليوم.</div>`}</section>` : "";

  const posts = content ? d.posts_today : [];
  const pend = content ? Number(d.reviews_pending) || 0 : 0;
  const postsPanel = content ? `<section class="panel"><h2>منشورات اليوم <span class="n">${posts.length}</span></h2>
    ${pend ? `<a class="hm-pend" href="#/content">${pend === 1 ? "منشور واحد بانتظار موافقتك" : `${pend} منشورات بانتظار موافقتك`} ←</a>` : ""}
    ${posts.length ? `<ul class="hm-list">${posts.map((c) => postHTML(c, ctx)).join("")}</ul>` : `<div class="empty">ما في منشورات مجدولة اليوم.</div>`}</section>` : "";

  const latest = sales ? (d.latest || []).slice(0, 12) : [];
  const latestPanel = sales ? `<section class="panel"><h2>آخر التحديثات</h2>
    ${latest.length ? `<ul class="hm-list">${latest.map((u) => updHTML(u, ctx)).join("")}</ul>` : `<div class="empty">ما في تحديثات بعد.</div>`}</section>` : "";

  const sumPanel = sales ? `<section class="panel"><h2>ملخص المنتجات</h2><div class="hm-prod">${prods.map((p) => {
    const by = p.by_status || {};
    const chips = P.STATUS_ORDER.filter((s) => by[s]).map((s) => `<span class="pl-st ${P.STATUS[s].c}">${P.STATUS[s].t}<b>${Number(by[s])}</b></span>`).join("");
    return `<div class="pc"><h3>${esc(p.label)} <span>${Number(p.companies) || 0} شركة</span></h3><div class="row">${chips || `<span class="muted small">لسا ما في شركات.</span>`}</div>
      ${ctx.hasModule("sales") ? `<a class="small" href="#/sales/p/${esc(p.product)}">التحليلات ←</a>` : ""}</div>`;
  }).join("")}</div></section>` : "";

  ctx.el.innerHTML = `<div class="hm-head page-head"><div><h1>${esc(greet(ctx.me.name))}</h1><span class="muted">${esc(P.longDay(t))}</span></div></div>
    ${due}
    <div class="hm-grid"><div class="hm-col">${sales && pc ? listPanel(ctx, dl, t, pc) : ""}${tasksPanel}${postsPanel}</div><div class="hm-col">${latestPanel}${sumPanel}</div></div>`;
}

export async function mount(ctx) {
  useStyle("home", CSS);
  const el = ctx.el;
  const api = P.api(ctx);
  el.innerHTML = `<p class="muted">جارِ التحميل…</p>`;
  const getList = () => (ctx.hasModule("companies") || ctx.hasModule("followups") ? api.dailyList().catch(() => null) : Promise.resolve(null));
  let [d, dl] = await Promise.all([api.overview(), getList()]);
  if (!ctx.isCurrent()) return;
  const mkPc = () => { if (!dl || !Array.isArray(dl.items) || !dl.items.length) return null; const its = paceItems(dl); return { its, p: PC.pacer(dl.day, its) }; };
  let pc = mkPc();
  const draw = () => { const y = window.scrollY; render(ctx, d || {}, dl, pc); window.scrollTo(0, y); };
  draw();
  // the locks open by themselves (slot time, gap countdown): redraw every 30 s while the page is open
  const tick = setInterval(() => { if (!ctx.isCurrent()) return clearInterval(tick); if (!document.hidden && pc) draw(); }, 30000);
  el.addEventListener("click", (e) => {
    const a = e.target.closest("a.ct-send"); if (!a || !pc) return;
    const it = pc.its.find((x) => x.key === a.dataset.k); if (!it) return;
    // second number of the same shop within a minute (chat did not open on the first prefix): no new send counted
    const prev = pc.p.sentAt(it);
    if (prev && Date.now() - prev < 60000) return;
    if (!PC.guardClick(pc.p, it)) { e.preventDefault(); return; }
    setTimeout(draw, 300);
  });

  el.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.done) {
      b.disabled = true;
      try {
        await api.taskDone(Number(b.dataset.done));
        toast("تمام، المهمة خلصت");
        d = await api.overview();
        if (ctx.isCurrent()) draw();
      } catch (err) { b.disabled = false; toast("ما انحفظ: " + P.hubErr(err)); }
    } else if (b.dataset.unsend && pc) {
      const it = pc.its.find((x) => x.key === b.dataset.unsend);
      if (it) { pc.p.unmark(it); draw(); toast("رجعت. الوقت بين الرسائل بينحسب من آخر رسالة انبعتت."); }
    } else if (b.hasAttribute("data-copy")) {
      const txt = b.parentElement.querySelector("span").textContent;
      try { await navigator.clipboard.writeText(txt); toast("انتسخت الرسالة"); } catch { toast("ما زبط النسخ، حدّدي النص يدوياً"); }
    }
  });
}
