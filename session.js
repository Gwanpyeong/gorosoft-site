/* 자동 로그아웃 — 로그인한 시각부터 정해진 시간이 지나면 로그아웃합니다.
   시간을 바꾸려면 아래 두 숫자만 고치면 됩니다. */
import { isAdmin } from '/admin-config.js?v=20261228b';
const HOUR = 60 * 60 * 1000;
const MEMBER_MS = 7 * 24 * HOUR; /* 일반 회원: 7일 */
const ADMIN_MS = 2 * HOUR;       /* 관리자: 2시간 */

let timer = null, check = null;
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && check) check(); });

/* 만료됐으면 로그아웃하고 true를 돌려줍니다. 아니면 화면이 열려 있는 동안에도 만료 시각에 맞춰 로그아웃합니다.
   onExpire: 로그아웃한 뒤 할 일 (예: 로그인 화면으로 이동) */
export async function expireSession(a, auth, user, onExpire) {
  clearTimeout(timer); check = null;
  if (!user) return false;
  let end;
  try { end = new Date((await user.getIdTokenResult()).authTime).getTime() + (isAdmin(user) ? ADMIN_MS : MEMBER_MS); }
  catch (_) { return false; }
  if (!end || auth.currentUser !== user) return false;
  const finish = async () => { clearTimeout(timer); check = null; try { await a.signOut(auth); } catch (_) {} if (onExpire) onExpire(); };
  if (Date.now() >= end) { await finish(); return true; }
  check = () => { if (auth.currentUser !== user) return; if (Date.now() >= end) finish(); else { clearTimeout(timer); timer = setTimeout(() => check && check(), Math.min(end - Date.now(), 12 * HOUR)); } };
  check();
  return false;
}
