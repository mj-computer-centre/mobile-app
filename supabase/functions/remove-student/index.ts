// POST { userId } → { removed: true } : staff delete a student's account, with everything kept
// for it (profile, progress, test attempts), exactly as if the student had pressed Delete my
// account. Staff only. Someone on the staff is refused: they are taken off Staff first, so an
// owner can never be deleted from here. Shapes: removeStudentRequestSchema and
// removeStudentResponseSchema in packages/shared.
import { requireStaff, serviceClient } from '../_shared/auth.ts';
import { errorResponse, json, preflight } from '../_shared/http.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight();
  if (req.method !== 'POST') return errorResponse('unknown', 405);

  const caller = await requireStaff(req);
  if (caller instanceof Response) return caller;

  const body = await req.json().catch(() => null);
  const userId: unknown = body?.userId;
  if (typeof userId !== 'string' || !UUID.test(userId)) return errorResponse('unknown', 400);

  const admin = serviceClient();
  const staff = await admin.from('staff').select('user_id').eq('user_id', userId).maybeSingle();
  if (staff.error) {
    console.error('remove-student: staff check failed', staff.error.message);
    return errorResponse('unknown', 500);
  }
  if (staff.data) return errorResponse('student_is_staff', 409);

  const { error } = await admin.auth.admin.deleteUser(userId);
  // Already gone (deleted by themselves a moment ago) is what staff wanted.
  if (error && error.status !== 404) {
    console.error('remove-student: deleteUser failed', error.message);
    return errorResponse('unknown', 500);
  }
  return json({ removed: true });
});
