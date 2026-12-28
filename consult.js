/* 개발 상담 신청 창 — 신청 내용은 Firestore inquiries에 저장되고, 관리자만 읽을 수 있습니다 (보안 규칙) */
import { firebaseConfig, SDK } from '/firebase-config.js?v=20261026b';

const $ = (id) => document.getElementById(id);
const dlg = $('consult'), form = $('cForm'), msg = $('cMsg'), btn = $('cSubmit'), done = $('cDone');
const LAST = 'gs_consult_last';
let openedAt = 0, busy = false;

function fmtPhone(v) {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.startsWith('02')) {
    if (d.length <= 2) return d;
    if (d.length <= 5) return d.slice(0, 2) + '-' + d.slice(2);
    return d.slice(0, 2) + '-' + d.slice(2, d.length - 4 < 5 ? 5 : d.length - 4) + '-' + d.slice(d.length - 4 < 5 ? 5 : d.length - 4, 10);
  }
  if (d.length <= 3) return d;
  if (d.length <= 7) return d.slice(0, 3) + '-' + d.slice(3);
  const cut = d.length === 11 ? 7 : 6;
  return d.slice(0, 3) + '-' + d.slice(3, cut) + '-' + d.slice(cut);
}
$('cPhone').addEventListener('input', () => { $('cPhone').value = fmtPhone($('cPhone').value); });
$('cText').addEventListener('input', () => { $('cCount').textContent = $('cText').value.length + ' / 1000'; });

function open() {
  if (!done.hidden) { done.hidden = true; form.hidden = false; }
  msg.textContent = ''; openedAt = Date.now();
  dlg.showModal(); document.documentElement.style.overflow = 'hidden';
}
/* 버튼이 어디에 있든 data-consult가 붙어 있으면 창을 엽니다 */
document.addEventListener('click', (e) => {
  const t = e.target.closest && e.target.closest('[data-consult]');
  if (t) { e.preventDefault(); open(); }
});
dlg.addEventListener('close', () => { document.documentElement.style.overflow = ''; });
$('cClose').addEventListener('click', () => dlg.close());
$('cDoneClose').addEventListener('click', () => dlg.close());

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (busy) return;
  const v = (id) => $(id).value.trim();
  const data = { name: v('cName'), company: v('cOrg'), phone: v('cPhone'), email: v('cEmail'), message: v('cText') };
  if (!data.name) { msg.textContent = '담당자명을 입력해 주세요.'; $('cName').focus(); return; }
  if (!/^0\d{1,2}-\d{3,4}-\d{4}$/.test(data.phone)) { msg.textContent = '연락처를 정확히 입력해 주세요. 예: 010-1234-5678'; $('cPhone').focus(); return; }
  if (data.message.length < 5) { msg.textContent = '문의 내용을 조금 더 자세히 적어 주세요.'; $('cText').focus(); return; }
  if (!$('cAgree').checked) { msg.textContent = '개인정보 수집·이용에 동의해 주세요.'; $('cAgree').focus(); return; }
  if (Date.now() - openedAt < 2000) { msg.textContent = '잠시 후 다시 눌러 주세요.'; return; }
  let last = 0; try { last = +localStorage.getItem(LAST) || 0; } catch (_) {}
  if (Date.now() - last < 60000) { msg.textContent = '방금 신청하셨어요. 1분 뒤에 다시 보낼 수 있습니다.'; return; }
  busy = true; btn.disabled = true; btn.textContent = '보내는 중…'; msg.textContent = '';
  try {
    if (!$('cSite').value) { /* 사람 눈에 안 보이는 칸이 채워져 있으면 자동 입력으로 보고 저장하지 않습니다 */
      const [appMod, fs] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-firestore-lite.js')]);
      const db = fs.getFirestore(appMod.initializeApp(firebaseConfig));
      await fs.addDoc(fs.collection(db, 'inquiries'), { ...data, status: 'new', createdAt: fs.serverTimestamp() });
    }
    try { localStorage.setItem(LAST, Date.now()); } catch (_) {}
    form.reset(); $('cCount').textContent = '0 / 1000';
    form.hidden = true; done.hidden = false; $('cDoneClose').focus();
  } catch (_) {
    msg.textContent = '신청을 보내지 못했습니다. 잠시 후 다시 시도하거나 010-9439-8428로 전화해 주세요.';
  } finally { busy = false; btn.disabled = false; btn.textContent = '상담 신청하기'; }
});
