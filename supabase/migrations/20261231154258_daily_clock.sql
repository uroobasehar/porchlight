-- Checks every minute, on the server, for anyone who missed their daily check-in.
select cron.schedule('porchlight-daily', '* * * * *', $$select private.check_daily()$$);
