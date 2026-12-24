import { corsHeaders, requireVerifiedActiveActor } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { admin, user, role } = await requireVerifiedActiveActor(req, ['teacher', 'admin']);
    const { examId, studentEmails } = await req.json();

    const { data: exam } = await admin.from('exams').select('teacher_uid').eq('id', examId).maybeSingle();
    if (!exam || (role !== 'admin' && exam.teacher_uid !== user.id)) {
      return new Response(JSON.stringify({ error: 'Exam not found or permission denied.' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const emails = Array.isArray(studentEmails) ? studentEmails.map((e) => String(e).trim().toLowerCase()) : [];
    const { data: foundUsers } = await admin.from('users').select('id, email').in('email', emails);

    const assigned: string[] = [];
    const notFound: string[] = [];
    const byEmail = new Map((foundUsers ?? []).map((u) => [u.email.toLowerCase(), u.id]));

    for (const email of emails) {
      const uid = byEmail.get(email);
      if (!uid) {
        notFound.push(email);
      } else {
        await admin.from('assignments').upsert({ exam_id: examId, student_uid: uid, assigned_by: user.id });
        assigned.push(email);
      }
    }

    return new Response(
      JSON.stringify({
        assigned,
        assignedCount: assigned.length,
        invalidEmails: [],
        notFoundEmails: notFound,
        skippedExisting: [],
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (err) {
    if (err instanceof Response) return err;
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
