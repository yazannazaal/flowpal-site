// Safe-contact rules for first messages from the company WhatsApp (Yazan 2026-12-17, after the 2026-12-15 restriction
// for «unwanted / automated / bulk» messages). Used by home.js (Omar's daily list) and sara.js (the «التواصل» page).
//
// The app enforces the pacing, so Dania can send the day's list in portions at different times without counting:
//   * the list is split into time slots (دفعات); a store's send button opens only when its slot has started,
//   * at least GAP_MIN minutes between two first messages (any store, any slot),
//   * at most DAY_MAX first messages a day, and at most PER_SLOT per slot.
// Sends are remembered on this device (localStorage, per day) and also taken from the list itself (a store whose status
// moved / last_contacted_at today counts as sent). No server table: nothing to run in SQL.
//
// Per-store data travels inside the list line (written by Omar, ops/hub/daily_list_push.py / maher 2026-12-17):
//   «... ⟦slot=15:00⟧ ⟦msg=the personalized first message⟧». parseLine() strips the markers.
// A list without markers gets slots by order (PER_SLOT stores per slot from DEFAULT_SLOTS) and no prefilled text.
import { esc, toast } from "../lib.js";

export const GAP_MIN = 4;
export const DAY_MAX = 20;
export const PER_SLOT = 5;
export const DEFAULT_SLOTS = ["10:00", "12:30", "15:00", "18:00"];

const TZ = "Asia/Hebron";
const tFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const dFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const nowHM = () => tFmt.format(new Date());
const todayStr = () => dFmt.format(new Date());
/** «15:00» -> «3:00 PM» (Yazan 2026-12-17: 12-hour times with AM/PM). */
export const h12 = (hm) => { const [h, m] = String(hm || "").split(":").map(Number); if (!isFinite(h)) return hm || ""; return `${((h + 11) % 12) + 1}:${String(m || 0).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
const mins = (hm) => { const [h, m] = String(hm || "0:0").split(":").map(Number); return h * 60 + (m || 0); };

export const RULES = [
  ["بالدفعات بس", `القائمة مقسّمة لدفعات بأوقات مختلفة (${PER_SLOT} محلات بالدفعة). زر الإرسال بيفتح لحاله لما يجي وقت الدفعة، وبيوصلك إشعار من عمر بوقتها.`],
  ["فرق بين كل رسالة والتانية", `على الأقل ${GAP_MIN} دقائق بين كل محل والتاني. التطبيق بيقفل الزر ويعدّ الوقت.`],
  ["الحد اليومي", `${DAY_MAX} رسالة أولى باليوم بالكتير من رقم الشركة. ولا مرة 10 رسائل ورا بعض.`],
  ["رسالة مخصصة لكل محل", "كل محل إله رسالته من عمر. لا تبعتي نفس النص («مرحبا» أو «يعطيكم العافية») لكل المحلات، ولا تنسخي رسالة محل لمحل تاني."],
  ["رسالة وحدة وبس", "بدون روابط، بدون أسعار، بدون صور أو صوتيات بأول رسالة. بعدها استني رده، ولا تبعتي تذكير لنفس اليوم."],
  ["انتبهي للعلامات", "إذا الرسالة ضلت علامة وحدة (✓) أو الرقم مش على واتساب، لا تعيدي عليه، وكمّلي بالمحل اللي بعده بوقته."],
  ["إذا في رد سلبي أو حظر", "إذا حدا قال «لا» أو «مين انتو»، رد قصير مهذب ووقفي. إذا طلع إشعار تقييد أو كتير محلات ما وصلتهم الرسالة: وقفي إرسال اليوم وخبّري يزن."],
  ["من واتساب الشركة بس", "الرسالة الأولى من رقم الشركة، وسارة بتكمّل بعد ما يرد المحل. ما في متابعة تلقائية هلأ."],
];

export const RULES_CSS = `
.ct-rules{background:#FFF8E6;border:1px solid #F0D58A;border-radius:var(--radius);padding:12px 14px;margin-bottom:14px;color:#4A3504}
.ct-rules summary{cursor:pointer;font:600 15px/1.4 var(--f-head)}
.ct-rules ol{margin:8px 0 0;padding-inline-start:20px;display:grid;gap:6px;font-size:14px;line-height:1.5}
.ct-rules ol b{display:block}
.ct-rules .why{font-size:12.5px;color:#6B5310;margin:8px 0 0}
.ct-slot{margin:12px 0 4px;display:flex;flex-wrap:wrap;align-items:baseline;gap:8px;font:600 14px/1.3 var(--f-head)}
.ct-slot span{font:400 12.5px var(--f-body);color:var(--muted)}
.ct-slot.open{color:var(--teal-ink)}
.ct-status{background:var(--soft);border-radius:8px;padding:8px 12px;font-size:13.5px;margin:0 0 8px}
.ct-msg{background:#F3F7F6;border-radius:8px;padding:8px 10px;margin-top:6px;font-size:14px;white-space:pre-wrap;overflow-wrap:anywhere}
.ct-msg small{display:block;color:var(--muted);font-size:11.5px;margin-bottom:2px}
.ct-lock{font-size:12.5px;color:#8A5A00;margin-top:6px}
a.ct-locked{opacity:.45;filter:grayscale(.6)}`;

/** The rules box (open = expanded). */
export function rulesBox(open = false) {
  return `<details class="ct-rules"${open ? " open" : ""}><summary>تعليمات التواصل الآمن (عشان ما يرجع تقييد الواتساب)</summary>
    <ol>${RULES.map(([t, d]) => `<li><b>${esc(t)}</b>${esc(d)}</li>`).join("")}</ol>
    <p class="why">ليش؟ يوم 15/12 انقيّد رقم الشركة بسبب رسائل «مرحبا» متطابقة كتير بدقائق قليلة. التطبيق هلأ بيطبّق هالقواعد بقائمة عمر.</p></details>`;
}

/** Split «⟦slot=..⟧ ⟦msg=..⟧» markers out of a list line. */
export function parseLine(line) {
  let s = String(line || ""), slot = "", msg = "";
  s = s.replace(/\s*⟦slot=([0-2]?\d:[0-5]\d)⟧/, (_, v) => { slot = v.padStart(5, "0"); return ""; });
  s = s.replace(/\s*⟦msg=([\s\S]*?)⟧/, (_, v) => { msg = v.trim(); return ""; });
  return { line: s.trim(), slot, msg };
}

/** Slot per item: its own marker, else PER_SLOT per default slot by order. */
export function assignSlots(items) {
  return items.map((it, n) => it.slot || DEFAULT_SLOTS[Math.min(Math.floor(n / PER_SLOT), DEFAULT_SLOTS.length - 1)]);
}

const KEY = (day) => "fp-sends-" + day;
function readSends(day) { try { return JSON.parse(localStorage.getItem(KEY(day)) || "{}"); } catch { return {}; } }
function writeSends(day, s) { try { localStorage.setItem(KEY(day), JSON.stringify(s)); } catch { /* private mode */ } }

/** Pacing state for the day's list. items = [{key, slot, sent(bool), sentAt(ms|null)}]. */
export function pacer(day, items) {
  const isToday = day === todayStr();
  const local = readSends(day);
  const sentAt = (it) => local[it.key] || it.sentAt || (it.sent ? 0 : null);
  const state = () => {
    const times = items.map(sentAt).filter((t) => t !== null);
    const count = times.length;
    const last = Math.max(0, ...times);
    const waitGap = last ? Math.max(0, Math.ceil((last + GAP_MIN * 6e4 - Date.now()) / 6e4)) : 0;
    return { count, last, waitGap };
  };
  /** why this item cannot be sent now ('' = allowed). */
  const blocked = (it) => {
    if (sentAt(it) !== null) return "انبعتلهم";
    if (!isToday) return "هاي قائمة يوم سابق";
    const st = state();
    if (st.count >= DAY_MAX) return `خلص الحد اليومي (${DAY_MAX}). كمّلي بكرة.`;
    if (mins(nowHM()) < mins(it.slot)) return `بتفتح الساعة ${h12(it.slot)}`;
    const inSlot = items.filter((x) => x.slot === it.slot && sentAt(x) !== null).length;
    if (inSlot >= PER_SLOT) return `خلصت هالدفعة (${PER_SLOT}). استني الدفعة الجاية.`;
    if (st.waitGap > 0) return `استني ${st.waitGap} د قبل الرسالة الجاية`;
    return "";
  };
  return {
    isToday, state, blocked, sentAt,
    mark(it) { local[it.key] = Date.now(); writeSends(day, local); },
    unmark(it) { delete local[it.key]; writeSends(day, local); },
    slotOpen: (slot) => isToday && mins(nowHM()) >= mins(slot),
    nextSlot: () => [...new Set(items.map((i) => i.slot))].sort().find((s) => mins(s) > mins(nowHM())) || "",
  };
}

/** Click guard for a send link: returns true if the link may open (and records the send). */
export function guardClick(p, it) {
  const why = p.blocked(it);
  if (why) { toast(why); return false; }
  p.mark(it);
  return true;
}
