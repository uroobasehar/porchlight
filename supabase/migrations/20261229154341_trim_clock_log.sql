-- The trip clock writes a line to its log every minute. Keep three days of it.
select cron.schedule('porchlight-trim-clock-log', '17 3 * * *', $$delete from cron.job_run_details where end_time < now() - interval '3 days'$$);
