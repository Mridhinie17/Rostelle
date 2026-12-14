create table if not exists workspace(id int primary key check(id=1), revision int not null, settings jsonb not null);
create table if not exists pods(id text primary key,data jsonb not null);
create table if not exists people(id text primary key,data jsonb not null,pod text generated always as(data->>'pod') stored references pods deferrable initially deferred);
do $$ begin
 if not exists(select from pg_constraint where conname='pod_lead_fk') then
 alter table pods add column lead text generated always as(nullif(data->>'lead','')) stored,add constraint pod_lead_fk foreign key(lead) references people deferrable initially deferred;
 end if;
end $$;
create table if not exists brands(id text primary key,data jsonb not null,pod text generated always as(data->>'pod') stored references pods deferrable initially deferred);
create table if not exists processes(id text primary key,data jsonb not null);
create table if not exists rules(id text primary key,data jsonb not null,brand text generated always as(data->>'brand') stored references brands deferrable initially deferred,process text generated always as(data->>'process') stored references processes deferrable initially deferred,unique(brand,process));
create table if not exists allocations(id text primary key,data jsonb not null,person text generated always as(data->>'person') stored references people deferrable initially deferred,rule text generated always as(data->>'rule') stored references rules deferrable initially deferred,unique(person,rule));
create table if not exists holidays(id text primary key,data jsonb not null);
create table if not exists requests(id text primary key,data jsonb not null,person text generated always as(data->>'person') stored references people deferrable initially deferred);
create table if not exists plans(id text primary key,data jsonb not null);
create index if not exists plan_month on plans((data->>'month'));
create table if not exists events(id text primary key,data jsonb not null);
create table if not exists notices(id text primary key,data jsonb not null);
create table if not exists users(id text primary key,password text not null,role text not null,person text references people deferrable initially deferred);
create table if not exists sessions(id text primary key,account text references users on delete cascade,expires timestamptz not null);
