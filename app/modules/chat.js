// Module "chat": Dania <-> Omar / Salma, one thread each (Yazan 2026-12-02).
// Data: rpc('hub_chat_threads'), rpc('hub_chat_list', {p_thread, p_after}), rpc('hub_chat_send', {p_thread, p_body}).
// Text only. The agents answer from the cloud (n8n fires the routine); a new agent message also pushes a notification.
// The open thread polls every 6 s while it is the current page. ?demo: in-memory messages, no agent.
import { $, esc, fmtDT, useStyle, ok, toast, errText } from "../lib.js";

// links in a message (photos / videos from the team) open in a new tab; the text is escaped first
const linkify = (h) => h.replace(/https:\/\/[^\s<]+/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${u.length > 40 ? u.slice(0, 38) + "…" : u}</a>`);
const NAME = { omar: "عمر", salma: "سلمى" };
const ROLE = { omar: "المتاجر والعملاء", salma: "المحتوى" };

const CSS = `
.ch-list{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.ch-list a{display:flex;align-items:center;gap:12px;background:var(--card);border:1px solid var(--line);border-radius:var(--radius);padding:14px 16px;text-decoration:none;color:inherit}
.ch-list a:hover{border-color:var(--ink)}
.ch-av{width:42px;height:42px;flex:none;border-radius:50%;background:var(--soft);display:grid;place-items:center;font-weight:700;font-family:var(--f-head)}
.ch-main{min-width:0;flex:1}
.ch-main b{display:block;font-size:16px}
.ch-main span{display:block;font-size:13.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ch-unread{min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:var(--teal);color:#05221E;font-size:12px;font-weight:700;display:grid;place-items:center}
.ch-head{display:flex;align-items:center;gap:10px;margin-bottom:10px}
.ch-head a{font-size:14px}
.ch-box{display:flex;flex-direction:column;height:calc(100dvh - 190px);min-height:320px;background:var(--card);border:1px solid var(--line);border-radius:var(--radius);overflow:hidden}
.ch-msgs{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:8px}
.ch-m{max-width:82%;padding:9px 12px;border-radius:14px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:15px;line-height:1.6}
.ch-m small{display:block;margin-top:3px;font-size:11px;opacity:.65}
.ch-m.me{align-self:flex-start;background:var(--teal);color:#05221E;border-end-start-radius:4px}
.ch-m.them{align-self:flex-end;background:var(--soft);border-end-end-radius:4px}
.ch-form{display:flex;gap:8px;padding:10px;border-top:1px solid var(--line);background:var(--paper)}
.ch-form textarea{flex:1;resize:none;min-height:44px;max-height:140px;border:1px solid var(--line);border-radius:10px;padding:10px 12px;font:inherit;background:var(--card)}
.ch-hint{font-size:12.5px;color:var(--muted);margin:8px 2px 0}
@media (min-width:900px){.ch-box{height:calc(100vh - 220px)}}`;

function demoApi() {
  const msgs = { omar: [], salma: [] };
  let n = 0;
  return {
    async threads() { return ["omar", "salma"].map((t) => ({ thread: t, unread: 0, last: msgs[t].slice(-1)[0] ? { body: msgs[t].slice(-1)[0].body, sender: msgs[t].slice(-1)[0].sender } : null })); },
    async list(t, after) { return msgs[t].filter((m) => m.id > after); },
    async send(t, body) { msgs[t].push({ id: ++n, sender: "me", body, at: new Date().toISOString() }); },
  };
}
function liveApi(sb) {
  return {
    async threads() { return ok(await sb.rpc("hub_chat_threads")) || []; },
    async list(t, after) { return ok(await sb.rpc("hub_chat_list", { p_thread: t, p_after: after })) || []; },
    async send(t, body) { ok(await sb.rpc("hub_chat_send", { p_thread: t, p_body: body })); },
  };
}

const initial = (t) => NAME[t].charAt(0);

export async function mount(ctx) {
  useStyle("chat", CSS);
  const el = ctx.el;
  const api = ctx.demo ? demoApi() : liveApi(ctx.sb);
  const thread = decodeURIComponent(ctx.path || "").replace(/\/+$/, "");
  if (NAME[thread]) return openThread(ctx, el, api, thread);
  el.innerHTML = `<p class="muted">جارِ التحميل…</p>`;
  const rows = await api.threads();
  if (!ctx.isCurrent()) return;
  el.innerHTML = `<div class="page-head"><h1>المحادثات</h1></div>
    <p class="muted small" style="margin:-6px 0 12px">احكي مع عمر عن المتاجر والعملاء، ومع سلمى عن المحتوى. الرد بيوصلك هون وبإشعار على جوالك.</p>
    ${rows.length ? `<ul class="ch-list">${rows.map((r) => `<li><a href="${ctx.base}/${r.thread}">
      <span class="ch-av" aria-hidden="true">${esc(initial(r.thread))}</span>
      <span class="ch-main"><b>${esc(NAME[r.thread])} <span style="display:inline;font-weight:400;font-size:13px">· ${esc(ROLE[r.thread])}</span></b>
        <span>${r.last ? esc((r.last.sender === r.thread ? "" : "أنتِ: ") + r.last.body) : "ابدأي المحادثة"}</span></span>
      ${r.unread ? `<span class="ch-unread" aria-label="${r.unread} رسائل جديدة">${r.unread}</span>` : ""}</a></li>`).join("")}</ul>`
      : `<div class="empty">ما في محادثات متاحة إلك.</div>`}`;
}

async function openThread(ctx, el, api, thread) {
  el.innerHTML = `<div class="ch-head"><a href="${ctx.base}">← المحادثات</a><h1 style="margin:0;font-size:20px">${esc(NAME[thread])}</h1><span class="muted small">${esc(ROLE[thread])}</span></div>
    <div class="ch-box"><div class="ch-msgs" id="chM" aria-live="polite"></div>
      <form class="ch-form" id="chF"><textarea id="chT" rows="1" maxlength="4000" placeholder="اكتبي رسالتك…" aria-label="رسالة"></textarea><button class="btn" id="chS" type="submit">إرسال</button></form></div>
    <p class="ch-hint">${esc(NAME[thread])} بيرد عادة خلال دقائق. إذا الموضوع مستعجل جداً، كلّمي يزن.</p>`;
  const box = $("#chM", el), ta = $("#chT", el), btn = $("#chS", el);
  let last = 0; const seen = new Set();
  const add = (rows) => {
    if (!rows.length) return;
    const stick = box.scrollHeight - box.scrollTop - box.clientHeight < 80 || last === 0;
    for (const m of rows) {
      if (seen.has(m.id)) continue; seen.add(m.id); last = Math.max(last, m.id);
      const mine = m.sender !== thread;
      const d = document.createElement("div");
      d.className = "ch-m " + (mine ? "me" : "them");
      d.innerHTML = `${linkify(esc(m.body))}<small>${esc(fmtDT(m.at))}</small>`;
      box.appendChild(d);
    }
    if (stick) box.scrollTop = box.scrollHeight;
  };
  add(await api.list(thread, 0));
  if (!ctx.isCurrent()) return;
  if (!box.children.length) box.innerHTML = `<p class="muted small" style="margin:auto">ابدأي المحادثة مع ${esc(NAME[thread])}.</p>`;
  const poll = async () => {
    if (!ctx.isCurrent() || !el.isConnected) return;
    if (!document.hidden) { try { const r = await api.list(thread, last); if (r.length && box.querySelector("p.muted")) box.innerHTML = ""; add(r); } catch { /* keep polling */ } }
    setTimeout(poll, 6000);
  };
  setTimeout(poll, 6000);
  $("#chF", el).addEventListener("submit", async (e) => {
    e.preventDefault();
    const body = ta.value.trim(); if (!body) return;
    btn.disabled = true;
    try {
      await api.send(thread, body); ta.value = ""; ta.style.height = "";
      if (box.querySelector("p.muted")) box.innerHTML = "";
      add(await api.list(thread, last));
    } catch (err) { toast("تعذّر الإرسال: " + errText(err)); }
    btn.disabled = false; ta.focus();
  });
  ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && matchMedia("(hover: hover)").matches) { e.preventDefault(); $("#chF", el).requestSubmit(); } });
  ta.addEventListener("input", () => { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 140) + "px"; });
}
