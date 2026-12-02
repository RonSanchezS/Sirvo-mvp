begin;

select plan(1);
select pass('local database accepts pgTAP tests');
select * from finish();

rollback;
