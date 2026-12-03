-- Officers receive cases at their stage of the process. The roster additionally
-- checks the registration role so finance cannot read names and dates of birth.
alter policy application_read on public.applications using (
 leader_id=(select auth.uid())
 or byes_private.staff('super_admin')
 or (state in ('submitted','under_review','changes_required','waitlisted') and byes_private.staff('registration_officer'))
 or (state in ('awaiting_payment','payment_submitted','payment_changes_required','confirmed') and byes_private.staff('finance_officer'))
);
