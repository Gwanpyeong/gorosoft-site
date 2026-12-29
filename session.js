/* 자동 로그아웃 — 로그인(또는 연장)한 뒤 1시간이 지나면 로그아웃합니다.
   남은 시간을 [data-session] 자리에 보여 주고, 끝나기 5분 전에 연장할지 묻습니다.
   시간을 바꾸려면 아래 두 숫자만 고치면 됩니다. */
const LIMIT_MS = 60 * 60 * 1000; /* 유지 시간: 1시간 */
const WARN_MS = 5 * 60 * 1000;   /* 미리 알림: 5분 전 */
const KEY = 'gs_session';

const CSS = `
.gs-time{display:inline-flex;align-items:center;gap:8px;font:500 13px/1 "Inter","Noto Sans KR",sans-serif;color:var(--muted);white-space:nowrap}
.gs-time b{color:var(--text);font-weight:600;font-variant-numeric:tabular-nums;min-width:2.9em;text-align:right}
.gs-time.low b{color:#ff8a80}
.gs-time button{background:none;border:1px solid var(--line);border-radius:6px;color:var(--text);font:600 12px var(--sans);padding:6px 9px;cursor:pointer}
.gs-time button:hover{border-color:var(--accent);color:var(--accent)}
.gs-dlg{background:var(--panel);color:var(--text);border:1px solid var(--line);border-radius:16px;padding:0;width:min(calc(100vw - 32px),380px);box-shadow:0 24px 60px rgba(0,0,0,.5)}
.gs-dlg::backdrop{background:rgba(5,8,16,.72)}
.gs-dlg .in{padding:28px 24px 22px;text-align:center}
.gs-dlg h2{font:700 20px/1.4 var(--sans);margin:0 0 8px}
.gs-dlg h2::before{content:none}
.gs-dlg p{margin:0;color:var(--muted);font-size:14px;line-height:1.7}
.gs-dlg .left{font:800 40px/1.2 "Inter",sans-serif;color:var(--accent);font-variant-numeric:tabular-nums;margin:14px 0 4px}
.gs-dlg .bt{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:10px;margin-top:22px}
.gs-dlg .btn{padding:13px;font-size:15px;border-radius:10px}`;

let cur = null; /* { a, auth, user, id, start, onExpire, warned } */
let ticker = null, dlg = null;

const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (_) { return null; } };
const write = (id, at) => { try { localStorage.setItem(KEY, JSON.stringify({ id, at })); } catch (_) {} };
const mmss = (ms) => { const t = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

async function info(user) {
  const t = await user.getIdTokenResult();
  return { id: user.uid + '@' + t.authTime, age: Math.max(0, new Date(t.issuedAtTime) - new Date(t.authTime)) || 0 };
}
/* 이 로그인의 시작(또는 마지막 연장) 시각. 기록이 없으면 서버가 준 시각끼리 비교해 계산하므로 기기 시계가 틀려도 괜찮습니다 */
function startOf(i) {
  const s = read(), now = Date.now();
  if (s && s.id === i.id && s.at > 0 && s.at <= now + 60000) return s.at;
  const at = now - i.age; write(i.id, at); return at;
}
/* 가입을 막 마쳤을 때처럼 지금부터 새로 1시간을 셉니다 */
export async function restartSession(user) { try { write((await info(user)).id, Date.now()); } catch (_) {} }

function extend() { if (!cur) return; cur.start = Date.now(); cur.warned = false; write(cur.id, cur.start); closeDlg(); tick(); }
function closeDlg() { if (dlg) { dlg.remove(); dlg = null; } }

function dialog(title, text, buttons, withTime) {
  closeDlg(); style();
  dlg = el('dialog', 'gs-dlg'); const box = el('div', 'in'), h = el('h2', '', title); h.id = 'gsTitle'; dlg.setAttribute('aria-labelledby', 'gsTitle');
  box.append(h, el('p', '', text));
  if (withTime) box.append(el('div', 'left', ''));
  const bt = el('div', 'bt');
  buttons.forEach(([label, fn, main]) => { const b = el('button', 'btn' + (main ? ' pri' : ''), label); b.type = 'button'; if (main) b.autofocus = true; b.addEventListener('click', fn); bt.append(b); });
  box.append(bt); dlg.append(box); document.body.append(dlg);
  const me = dlg; me.addEventListener('close', () => { if (dlg === me) closeDlg(); });
  me.showModal();
}
function style() { if (!document.getElementById('gsCss')) { const s = el('style'); s.id = 'gsCss'; s.textContent = CSS; document.head.append(s); } }

function paint(left) {
  document.querySelectorAll('[data-session]').forEach((slot) => {
    if (left == null) { slot.replaceChildren(); slot.hidden = true; return; }
    if (!slot.firstChild) {
      style();
      const w = el('span', 'gs-time'), t = el('span', '', '자동 로그아웃'), b = el('b'), x = el('button', '', '연장');
      b.setAttribute('role', 'timer'); x.type = 'button'; x.setAttribute('aria-label', '로그인 시간 1시간으로 연장'); x.addEventListener('click', extend);
      w.append(t, b, x); slot.append(w);
    }
    slot.hidden = false;
    slot.querySelector('b').textContent = mmss(left);
    slot.firstChild.classList.toggle('low', left <= WARN_MS);
  });
  const d = dlg && dlg.querySelector('.left'); if (d && left != null) d.textContent = mmss(left);
}

async function finish(silent) {
  const c = cur; stop();
  try { await c.a.signOut(c.auth); } catch (_) {}
  if (c.onExpire) c.onExpire();
  else if (!silent) dialog('자동으로 로그아웃되었습니다', '안전을 위해 로그인한 지 1시간이 지나 로그아웃했습니다.', [['닫기', closeDlg], ['다시 로그인', () => { location.href = '/login/'; }, true]]);
}
function stop() { clearInterval(ticker); ticker = null; cur = null; closeDlg(); paint(null); }

function tick() {
  if (!cur) return;
  if (cur.auth.currentUser !== cur.user) { stop(); return; }
  const left = cur.start + LIMIT_MS - Date.now();
  if (left <= 0) { finish(false); return; }
  if (left <= WARN_MS && !cur.warned) {
    cur.warned = true;
    const c = cur;
    dialog('곧 자동으로 로그아웃됩니다', '계속 이용하려면 로그인 시간을 연장해 주세요.', [
      ['로그아웃', async () => { stop(); try { await c.a.signOut(c.auth); } catch (_) {} if (c.onExpire) location.href = '/'; }],
      ['1시간 연장', extend, true]], true);
  }
  paint(left);
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tick(); });
/* 다른 탭에서 연장하면 이 탭에도 반영합니다 */
addEventListener('storage', (e) => {
  if (e.key !== KEY || !cur) return;
  const s = read(); if (s && s.id === cur.id && s.at > cur.start) { cur.start = s.at; cur.warned = false; closeDlg(); tick(); }
});

/* 이미 시간이 지났으면 로그아웃하고 true. 아니면 남은 시간을 세기 시작하고 false.
   onExpire: 시간이 지나 로그아웃한 뒤 할 일 (예: 로그인 화면으로 이동) */
export async function expireSession(a, auth, user, onExpire) {
  if (!user) { if (cur) stop(); return false; }
  let i; try { i = await info(user); } catch (_) { return false; }
  if (auth.currentUser !== user) return false;
  clearInterval(ticker);
  cur = { a, auth, user, id: i.id, start: startOf(i), onExpire, warned: false };
  if (Date.now() - cur.start >= LIMIT_MS) { await finish(true); return true; }
  tick(); ticker = setInterval(tick, 1000);
  return false;
}
