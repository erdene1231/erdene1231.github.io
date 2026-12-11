begin;

alter table public.study_groups add column link_slug text;
alter table study_private.practice_sets add column link_slug text;
create unique index study_group_link_slug_unique on public.study_groups(link_slug);
create unique index practice_set_link_slug_unique on study_private.practice_sets(group_id,link_slug);

create function study_private.readable_slug(label text, fallback text) returns text
language plpgsql immutable set search_path='' as $$
declare
  letters constant text := 'абвгдеёжзийклмноөпрстуүфхцчшщъыьэюя';
  latin constant text[] := array['a','b','v','g','d','e','yo','zh','z','i','i','k','l','m','n','o','o','p','r','s','t','u','u','f','kh','ts','ch','sh','shch','','y','','e','yu','ya'];
  value text := lower(translate(coalesce(label,''),'АБВГДЕЁЖЗИЙКЛМНОӨПРСТУҮФХЦЧШЩЪЫЬЭЮЯ',letters));
  result text := '';
  idx integer;
  letter_idx integer;
begin
  for idx in 1..length(value) loop
    letter_idx:=strpos(letters,substr(value,idx,1));
    result:=result||case when letter_idx>0 then latin[letter_idx] else substr(value,idx,1) end;
  end loop;
  result:=regexp_replace(normalize(result,NFKD),U&'[\0300-\036F]','','g');
  result:=trim(both '-' from left(regexp_replace(result,'[^a-z0-9]+','-','g'),64));
  if result='' then return fallback; end if;
  if result ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     then return fallback||'-'||result; end if;
  return result;
end;
$$;

-- Stable across renames. Uniqueness is global for groups and scoped to the
-- parent group for sets. Transaction locks serialize same-scope allocation.
create function study_private.assign_group_link_slug() returns trigger
language plpgsql security definer set search_path='' as $$
declare base text; candidate text; n integer := 0;
begin
 if tg_op='UPDATE' and old.link_slug is not null then new.link_slug:=old.link_slug; return new; end if;
 perform pg_advisory_xact_lock(196201,0);
 base:=study_private.readable_slug(new.name,'group'); candidate:=base;
 while exists(select 1 from public.study_groups g where g.link_slug=candidate) loop
   n:=n+1; candidate:=base||'-'||n;
 end loop;
 new.link_slug:=candidate; return new;
end;
$$;
create function study_private.assign_practice_link_slug() returns trigger
language plpgsql security definer set search_path='' as $$
declare base text; candidate text; n integer := 0;
begin
 if tg_op='UPDATE' and old.link_slug is not null then new.link_slug:=old.link_slug; return new; end if;
 perform pg_advisory_xact_lock(196202,hashtext(new.group_id::text));
 base:=study_private.readable_slug(new.title,'problemset'); candidate:=base;
 while exists(select 1 from study_private.practice_sets s where s.group_id=new.group_id and s.link_slug=candidate) loop
   n:=n+1; candidate:=base||'-'||n;
 end loop;
 new.link_slug:=candidate; return new;
end;
$$;

create trigger study_group_link_slug before insert or update on public.study_groups
 for each row execute function study_private.assign_group_link_slug();
create trigger practice_set_link_slug before insert or update on study_private.practice_sets
 for each row execute function study_private.assign_practice_link_slug();
do $$
declare row_id uuid;
begin
 for row_id in select id from public.study_groups order by created_at,id loop
   update public.study_groups set link_slug=null where id=row_id;
 end loop;
 for row_id in select id from study_private.practice_sets order by group_id,practice_date,id loop
   update study_private.practice_sets set link_slug=null where id=row_id;
 end loop;
end;
$$;
alter table public.study_groups alter column link_slug set not null;
alter table study_private.practice_sets alter column link_slug set not null;

-- A group link can be resolved by a signed-in recipient to request membership.
-- A private set key is resolved only under the existing practice-read policy.
create function study_private.resolve_study_link(group_key text,set_key text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare gid uuid; sid uuid; allowed boolean;
begin
 if auth.uid() is null then raise insufficient_privilege; end if;
 if group_key ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
   select g.id into gid from public.study_groups g where g.id=group_key::uuid;
 else
   select g.id into gid from public.study_groups g where g.link_slug=group_key;
 end if;
 if gid is null then return null; end if;
 allowed:=study_private.is_member(gid) or study_private.can_manage(gid);
 if allowed and set_key is not null then
   if set_key ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
     select s.id into sid from study_private.practice_sets s where s.group_id=gid and s.id=set_key::uuid;
   else
     select s.id into sid from study_private.practice_sets s where s.group_id=gid and s.link_slug=set_key;
   end if;
 end if;
 return jsonb_build_object('group_id',gid,'set_id',sid);
end;
$$;

create function public.study_resolve_link(p_group_key text,p_set_key text) returns jsonb
language sql stable security invoker set search_path='' as $$
 select study_private.resolve_study_link(p_group_key,p_set_key)
$$;
revoke all on function study_private.readable_slug(text,text),study_private.assign_group_link_slug(),
 study_private.assign_practice_link_slug(),study_private.resolve_study_link(text,text),public.study_resolve_link(text,text)
 from public,anon,authenticated;
grant execute on function study_private.resolve_study_link(text,text),public.study_resolve_link(text,text) to authenticated;

create or replace function study_private.practice_list(gid uuid, page_offset integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not (study_private.is_member(gid) or study_private.can_manage(gid)) then
  raise exception 'GROUP_PRACTICE_ACCESS' using errcode='42501';
 end if;
 if page_offset is null or page_offset < 0 then raise exception 'GROUP_PRACTICE_INVALID' using errcode='22023'; end if;
 return (select coalesce(jsonb_agg(to_jsonb(r) order by r.practice_date desc,r.id desc),'[]'::jsonb)
   from (select s.id,s.title,s.practice_date,s.link_slug from study_private.practice_sets s
     where s.group_id=gid order by s.practice_date desc,s.id desc limit 31 offset page_offset) r);
end;
$$;

notify pgrst, 'reload schema';
commit;
