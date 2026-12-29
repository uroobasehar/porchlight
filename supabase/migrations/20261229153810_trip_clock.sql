-- Looks for late, stopped and silent trips once a minute.
create extension if not exists pg_cron;
select cron.schedule('porchlight-trips', '* * * * *', 'select private.check_journeys()');
