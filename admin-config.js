/* 관리자 계정 판별 — 회원 관리 버튼을 보여 줄지 정하는 용도입니다.
   회원 목록을 실제로 막는 것은 Firestore 보안 규칙이라, 이 파일을 고쳐도 다른 계정은 목록을 볼 수 없습니다. */
const ADMIN_EMAIL = 'cube5828@gorosoft.co.kr';
export const isAdmin = (u) => !!(u && u.emailVerified && (u.email || '').toLowerCase() === ADMIN_EMAIL);
