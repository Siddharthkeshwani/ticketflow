begin;

do $$
declare
  profile_ids uuid[];
  profile_count integer;
  seed_scope record;
  seed_task record;
  project_uuid uuid;
  task_uuid uuid;
  project_owner uuid;
  step_number integer;
  sequence_number integer;
  step_title text;
begin
  select array_agg(id order by created_at, id) into profile_ids from public.profiles;
  profile_count := coalesce(cardinality(profile_ids), 0);
  select id into project_owner from public.profiles where role = 'admin' order by created_at, id limit 1;
  project_owner := coalesce(project_owner, profile_ids[1]);

  for seed_scope in select * from (values
    ('PAY', 'Payments Platform Revamp', 'Modernise the card-processing stack, improve reliability and make payment operations easier to support.'),
    ('MOB', 'Mobile App v3', 'Prepare the next mobile release, with improvements to account access, performance and navigation.'),
    ('HRP', 'HR Onboarding Portal', 'Give HR and managers a single place to track onboarding and employee requests.')
  ) as projects(key, name, description)
  loop
    insert into public.projects (key, name, description, owner_id)
    values (seed_scope.key, seed_scope.name, seed_scope.description, project_owner) on conflict (key) do nothing;
    select id into project_uuid from public.projects where key = seed_scope.key for update;
    update public.projects set owner_id = project_owner where id = project_uuid and owner_id is null
      and project_owner is not null;
    if not exists (select 1 from public.tasks where project_id = project_uuid) then
      sequence_number := 0;
      for seed_task in select * from (values
      (1, 'PAY', 'Migrate card tokenisation to new vault provider', 'in_progress', 'critical', 5, 'Move token creation and lookup to the new provider. Keep existing cards usable during cutover and verify rollback in staging.', '["Audit current token usage","Build vault adapter behind feature flag","Run dual-write in staging","Cut over and decommission old vault"]'::jsonb),
      (2, 'PAY', 'Add idempotency keys to the charge API', 'in_progress', 'high', 3, 'Retries can currently trigger duplicate charges. Store keys with charge results and verify that concurrent retries return the original response.', '["Define key scope and retention","Implement atomic key storage","Test parallel charge retries"]'::jsonb),
      (3, 'PAY', 'Fix duplicate refund webhook retries', 'qa', 'high', -1, 'Refund webhook retries can apply the same event twice. Deduplicate by provider event ID and verify replay behavior.', '["Capture duplicate delivery examples","Store processed event IDs","Verify retry behavior in QA"]'::jsonb),
      (4, 'PAY', 'Reconcile settlement files nightly', 'todo', 'medium', 14, 'Payments operations needs a daily comparison of provider settlement totals against the ledger. Store the reconciliation result and surface discrepancies for review.', '[]'::jsonb),
      (5, 'PAY', 'Add 3-D Secure challenge flow for EU cards', 'todo', 'high', 10, 'Send eligible card payments through the issuer challenge. Resume checkout cleanly after both a successful challenge and a user cancellation.', '["Map eligible payment scenarios","Implement the issuer redirect","Test approval and cancellation"]'::jsonb),
      (6, 'PAY', 'Rate-limit public payment-link endpoint', 'todo', 'medium', 9, 'Apply a request budget to public payment-link traffic. Preserve checkout for ordinary customers and verify that excess requests receive the expected response.', '[]'::jsonb),
      (7, 'PAY', 'Upgrade payments service to Python 3.12', 'todo', 'low', 30, 'Update the payments runtime and dependency pins. Verify the build and run the payment integration suite on the new version.', '[]'::jsonb),
      (8, 'PAY', 'Create Grafana dashboard for payment success rate', 'todo', 'medium', 12, 'Expose payment attempts and outcomes in a dashboard. Include a view by payment provider so on-call engineers can isolate regressions.', '[]'::jsonb),
      (9, 'PAY', 'Write runbook for failed payout investigation', 'todo', 'low', 20, 'Document how on-call staff should trace a failed payout. Include the escalation path and have another operator walk through the runbook.', '[]'::jsonb),
      (10, 'PAY', 'Remove legacy checkout v1 endpoints', 'released', 'medium', -10, 'Retire the old checkout endpoints after confirming migration. Check traffic and update the internal integration guide.', '[]'::jsonb),
      (11, 'PAY', 'Enable PCI-DSS audit logging', 'released', 'high', -20, 'Record access and administrative changes in the card processing environment. Verify audit records can be retrieved without including card data.', '[]'::jsonb),
      (12, 'PAY', 'Fix rounding error in multi-currency invoices', 'released', 'critical', -15, 'Several invoice totals differed from their line items for zero-decimal currencies. Apply the currency precision at calculation time and verify totals against reference invoices.', '[]'::jsonb),
      (13, 'PAY', 'Cache card BIN lookups', 'qa', 'medium', 2, 'Use a cache for repeated issuer lookups. Confirm that expiration refreshes stale issuer data and that misses still work.', '["Record baseline lookup latency","Add expiry and miss handling","Verify issuer refresh in QA"]'::jsonb),
      (14, 'PAY', 'Add chargeback evidence upload', 'qa', 'medium', 4, 'Give payments specialists a way to submit required evidence to the dispute provider. Validate the file metadata and confirm receipt is recorded.', '[]'::jsonb),
      (15, 'MOB', 'Redesign onboarding carousel', 'in_progress', 'medium', 6, 'Update the sequence shown to first-time users. Verify that swipe, skip and screen-reader navigation each lead to a usable home screen.', '["Agree on the onboarding sequence","Build the carousel screens","Test screen-reader navigation"]'::jsonb),
      (16, 'MOB', 'Fix crash on Android 14 when opening camera', 'todo', 'critical', 2, 'Opening the camera from a fresh session can crash on Android 14. Reproduce with a denied permission and verify that the app recovers safely.', '["Collect camera crash logs","Handle denied camera permission","Verify on Android 14"]'::jsonb),
      (17, 'MOB', 'Add biometric login', 'todo', 'high', 11, 'Let users opt in to biometric sign-in on supported devices. Keep password sign-in available when the device prompt fails or is cancelled.', '[]'::jsonb),
      (18, 'MOB', 'Offline mode for saved items', 'todo', 'medium', 25, 'Keep a local copy of saved items for use without connectivity. Refresh the list when the app reconnects and indicate when cached data is shown.', '[]'::jsonb),
      (19, 'MOB', 'Push notification deep links', 'qa', 'high', 3, 'Open the linked screen when a user taps a notification. Check cold starts, background sessions and links to unavailable content.', '["Catalog supported destinations","Route notification taps","Verify cold-start behavior"]'::jsonb),
      (20, 'MOB', 'Dark mode colour audit', 'qa', 'low', 7, 'Review text and control contrast on the mobile dark theme. Record fixes for any screen that fails the accessibility checks.', '[]'::jsonb),
      (21, 'MOB', 'Reduce app startup time below 2 seconds', 'released', 'high', -8, 'Defer work that can run after the initial screen loads. Confirm startup with repeated cold launches on a representative device.', '[]'::jsonb),
      (22, 'MOB', 'Migrate analytics SDK', 'released', 'medium', -12, 'Replace the mobile analytics integration and preserve the event contract. Validate event delivery for both guest and signed-in sessions.', '[]'::jsonb),
      (23, 'HRP', 'Automate laptop provisioning request', 'todo', 'high', 15, 'Open an equipment request when a new hire clears onboarding. Include the required role and start date, then verify that repeat updates create a single request.', '[]'::jsonb),
      (24, 'HRP', 'Add document e-signature for offer letters', 'in_progress', 'high', 8, 'Send offer letters for e-signature from the onboarding portal. Display the signature status and confirm that HR can find the signed document.', '["Map the offer approval states","Connect the signing service","Test completion and decline callbacks"]'::jsonb),
      (25, 'HRP', 'New-joiner checklist email reminders', 'todo', 'medium', 5, 'Send reminders for incomplete onboarding steps near the start date. Verify that completed steps and cancelled hires receive no follow-up.', '[]'::jsonb),
      (26, 'HRP', 'Fix manager approval loop on leave requests', 'qa', 'high', 1, 'Some leave requests return to pending after manager approval. Fix the state transition and confirm that a replay does not reopen the request.', '["Trace the approval transition","Prevent re-opening approved requests","Verify duplicate approvals in QA"]'::jsonb),
      (27, 'HRP', 'Import employee directory from CSV', 'released', 'medium', -6, 'Import approved employee records and validate required columns. Provide a summary of skipped records for the HR administrator.', '[]'::jsonb),
      (28, 'HRP', 'Role-based access for HR admins', 'released', 'high', -14, 'Limit sensitive onboarding actions to authorised HR staff. Confirm that ordinary managers can still see the requests assigned to them.', '[]'::jsonb)
      ) as tasks(sequence, project_key, title, status, priority, due_offset, description, subtasks)
      where project_key = seed_scope.key order by sequence
      loop
        sequence_number := sequence_number + 1;
        insert into public.tasks (project_id, title, description, status, priority, due_date, reporter_id, assignee_id)
        values (project_uuid, seed_task.title, seed_task.description, seed_task.status, seed_task.priority,
                current_date + seed_task.due_offset,
                profile_ids[1 + sequence_number % nullif(profile_count, 0)],
                profile_ids[1 + (sequence_number + 1) % nullif(profile_count, 0)])
        returning id into task_uuid;

        step_number := 0;
        for step_title in select value from jsonb_array_elements_text(seed_task.subtasks)
        loop
          step_number := step_number + 1;
          insert into public.subtasks(task_id, title, is_done)
          values (task_uuid, step_title,
                  seed_task.status = 'released' or
                  (seed_task.status = 'qa' and step_number <= 2) or
                  (seed_task.status = 'in_progress' and step_number = 1));
        end loop;
      end loop;
    end if;

    if profile_count > 0 then
      update public.tasks t set
        reporter_id = coalesce(t.reporter_id, profile_ids[1 + t.number % profile_count]),
        assignee_id = coalesce(t.assignee_id, profile_ids[1 + (t.number + 1) % profile_count])
      where t.project_id = project_uuid and (t.reporter_id is null or t.assignee_id is null);
    end if;
  end loop;
end $$;

commit;

-- Verification queries
select key, total_count, todo_count, in_progress_count, qa_count, released_count
from public.v_project_summary where key in ('PAY','MOB','HRP') order by key;
select count(*) as demo_subtasks from public.subtasks s join public.tasks t on t.id = s.task_id
join public.projects p on p.id = t.project_id where p.key in ('PAY','MOB','HRP');
select count(*) as profiles, count(*) filter (where role = 'admin') as admins from public.profiles;
select count(*) as assigned_tasks from public.tasks where assignee_id is not null;
