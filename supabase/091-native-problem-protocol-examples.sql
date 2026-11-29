-- Extend native statement documentation to explicit safe protocol examples.
-- No catalog rows, grants, tables, storage, auth or judge logic change.
-- Default, existing and unknown modes never bypass the batch I/O contract.
begin;
set local lock_timeout = '5s';
select pg_catalog.pg_advisory_xact_lock(72483160);
DO $guard$ begin
 if md5(pg_get_functiondef('public.validate_learning_problem(jsonb)'::regprocedure)) <> 'f49450474cf7748089d26d3d31ceeb85'
  or md5(pg_get_functiondef('public.validate_native_problem_statement(jsonb,jsonb)'::regprocedure)) <> '9b0b83947fae67bcf179ba560eae27af'
 then raise exception '091 installed statement validator baseline differs';end if;
end $guard$;
create or replace function public.validate_native_problem_statement(doc jsonb,provenance jsonb) returns void language plpgsql set search_path='' as $$
declare version jsonb;section jsonb;field text;d date;mn_samples jsonb;en_samples jsonb;
 protocol boolean; block jsonb; lines text[]; line text; parts text[]; mode text; scope text; token text; speakers jsonb; actor_mask integer; last_phase integer;
begin
 if doc is null or doc='null'::jsonb then
  if provenance is not null and provenance<>'null'::jsonb then raise exception 'NATIVE_STATEMENT_PROVENANCE_WITHOUT_BODY' using errcode='22023';end if;
  return;
 end if;
 if jsonb_typeof(provenance)is distinct from 'object' or pg_column_size(provenance)>16384 then raise exception 'Statement provenance required, at most16KB'using errcode='22023';end if;
 perform public.validate_tutorial_publication(doc->>'id',doc);
 protocol:=coalesce(doc->>'exampleMode'='protocol-v1',false);
 if doc?'exampleMode' and not protocol then raise exception 'Unsupported statement example mode' using errcode='22023';end if;
 foreach field in array array['mn','en'] loop
  version:=case when field='mn' then doc else doc#>'{translations,en}' end;
  if nullif(btrim(version->>'title'),'') is null or coalesce(jsonb_array_length(version->'sections'),0)<5 then raise exception 'Both statement languages require task/input/output/constraints/samples' using errcode='22023';end if;
  for section in select s from jsonb_array_elements(version->'sections')with ordinality x(s,n)where n<=5 loop
   if not exists(select 1 from jsonb_array_elements(section->'blocks') b where
    (b->>'type' in ('p','code')and nullif(btrim(b->>'text'),'')is not null)or
    (b->>'type'='rich'and exists(select 1 from jsonb_array_elements(b->'content')i where nullif(btrim(i->>'text'),'')is not null))or
    (b->>'type'='math'and nullif(btrim(b->>'tex'),'')is not null)or b->>'type' in ('list','ordered','table'))then raise exception 'Empty statement section' using errcode='22023';end if;
  end loop;
 end loop;
 select jsonb_agg(b->'text' order by n)into mn_samples from jsonb_array_elements(doc#>'{sections,4,blocks}')with ordinality x(b,n)where b->>'type'='code';
 select jsonb_agg(b->'text' order by n)into en_samples from jsonb_array_elements(doc#>'{translations,en,sections,4,blocks}')with ordinality x(b,n)where b->>'type'='code';
 if protocol then
  if coalesce(jsonb_array_length(mn_samples),0) not between 1 and 12 or mn_samples is distinct from en_samples then
   raise exception 'Literal protocol transcripts must match across languages' using errcode='22023';
  end if;
  for block in
   select value from jsonb_array_elements(doc#>'{sections,4,blocks}') where value->>'type'='code'
   union all
   select value from jsonb_array_elements(doc#>'{translations,en,sections,4,blocks}') where value->>'type'='code'
  loop
   if block->>'language' is distinct from 'Text' or length(block->>'text')>10000 then
    raise exception 'Protocol examples must be bounded text code blocks' using errcode='22023';
   end if;
   lines:=string_to_array(regexp_replace(block->>'text',E'\n$',''),E'\n');
   if coalesce(cardinality(lines),0) not between 2 and 500 then
    raise exception 'Each protocol transcript needs 2 to 500 lines' using errcode='22023';
   end if;
   scope:=null;speakers:='{}'::jsonb;last_phase:=-1;
   foreach line in array lines loop
    parts:=regexp_match(line,'^\[(grader|program)( (phase|instance)=(0|[1-9][0-9]{0,2}))?\]( (.*))?$');
    if parts is null or replace(line,chr(9),'') ~ ('['||chr(1)||'-'||chr(31)||chr(127)||'-'||chr(159)||']') then
     raise exception 'Invalid protocol transcript line; label the speaker and preserve the literal line' using errcode='22023';
    end if;
    mode:=coalesce(parts[3],'');
    if scope is null then scope:=mode;
    elsif scope<>mode then raise exception 'Keep one actor scope per protocol transcript' using errcode='22023';end if;
    token:=coalesce(parts[4],'');
    if mode='phase' then
     if token::int<last_phase then raise exception 'Protocol phases must stay in recorded order' using errcode='22023';end if;
     last_phase:=token::int;
    end if;
    actor_mask:=coalesce((speakers->>token)::int,0) | case when parts[1]='grader' then 1 else 2 end;
    speakers:=jsonb_set(speakers,array[token],to_jsonb(actor_mask),true);
   end loop;
   if exists(select 1 from jsonb_each(speakers) where value is distinct from '3'::jsonb) then
    raise exception 'Every protocol scope needs a grader line and a program line' using errcode='22023';
   end if;
  end loop;
 else
  if coalesce(jsonb_array_length(mn_samples),0)<2 or jsonb_array_length(mn_samples)%2<>0 or mn_samples is distinct from en_samples then raise exception 'Literal sample input/output pairs must match across languages' using errcode='22023';end if;
 end if;
 if not coalesce(public.valid_task_url(provenance->>'sourceUrl'),false) or length(provenance->>'sourceUrl')>1000 or coalesce(provenance->>'sourceSha256','')!~'^[a-f0-9]{64}$' then raise exception 'Source HTTPS/hash required' using errcode='22023';end if;
 if coalesce(provenance->>'rightsBasis','') not in ('original-functional-restatement','licensed','public-domain')then raise exception 'Supported rights basis required' using errcode='22023';end if;
 if provenance->>'rightsBasis'in('licensed','public-domain')and not coalesce(public.valid_task_url(provenance->>'rightsReference'),false)then raise exception 'License/permission reference required' using errcode='22023';end if;
 foreach field in array array['task','input','output','constraints','samples','translation','rights']loop
  if provenance#>array['checks',field]is distinct from 'true'::jsonb then raise exception 'Statement review incomplete: %',field using errcode='22023';end if;
 end loop;
 if coalesce(provenance->>'reviewedAt','')!~'^\d{4}-\d{2}-\d{2}$'then raise exception 'Review date required' using errcode='22023';end if;
 begin d:=(provenance->>'reviewedAt')::date;exception when others then raise exception 'Review date invalid' using errcode='22023';end;
 if to_char(d,'YYYY-MM-DD')<>provenance->>'reviewedAt'then raise exception 'Review date invalid' using errcode='22023';end if;
 -- Inline documents use text, MathJax and the existing typed native blocks.
 -- Images need separate reference lifecycle support and are deliberately rejected.
 if jsonb_path_exists(doc,'$.** ? (@.type == "image")') then raise exception 'Inline statement image references are not supported' using errcode='22023';end if;
end;$$;
CREATE OR REPLACE FUNCTION public.validate_learning_problem(p_body jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare rate integer;tag jsonb;hints jsonb;h jsonb;field text;
begin
 if p_body?'editorial' then perform public.validate_native_problem_editorial(nullif(p_body->'editorial','null'::jsonb));end if;
 if p_body#>>'{statement,exampleMode}'='protocol-v1' and coalesce(p_body->>'level','')<>'Interactive'
  and not exists (
   select 1 from jsonb_array_elements(case when jsonb_typeof(p_body->'tags')='array' then p_body->'tags' else '[]'::jsonb end) as tag_json
   where jsonb_typeof(tag_json)='string' and lower(btrim(tag_json#>>'{}')) in ('interactive','communication')
  ) then raise exception 'Protocol examples require an interactive or communication task' using errcode='22023';end if;
 if p_body ? 'statement' or p_body ? 'statementProvenance' then perform public.validate_native_problem_statement(nullif(p_body->'statement','null'::jsonb),nullif(p_body->'statementProvenance','null'::jsonb));end if;
 perform public.validate_priority_metadata(p_body);
 if p_body is null or jsonb_typeof(p_body)<>'object' or pg_column_size(p_body)>65536 then raise exception 'Бодлогын өгөгдөл буруу эсвэл хэт том байна.'; end if;
 if nullif(btrim(p_body->>'title'),'') is null or length(p_body->>'title')>200 then raise exception 'Бодлогын нэр 1–200 тэмдэгт байна.'; end if;
 if jsonb_typeof(p_body->'source') is distinct from 'string' then raise exception 'Source нэр оруулна уу.'; end if;
 p_body:=jsonb_set(p_body,'{source}',to_jsonb(public.normalize_problem_source(p_body->>'source')));
 if lower(p_body->>'source')='codeforces' then p_body:=jsonb_set(p_body,'{source}','"Codeforces"'::jsonb); end if;
 if nullif(btrim(p_body->>'ref'),'') is null or length(p_body->>'ref')>80 then raise exception 'Эх бодлогын ID оруулна уу.'; end if;
 if not public.valid_task_url(p_body->>'url') then raise exception 'HTTPS бодлогын холбоос оруулна уу.'; end if;
 if coalesce(p_body->>'editorialUrl','')<>'' and not public.valid_task_url(p_body->>'editorialUrl') then raise exception 'Editorial HTTPS холбоос байх ёстой.'; end if;
 if p_body->>'ratingKind'='unrated' then
  if p_body->'rating' is distinct from 'null'::jsonb then raise exception 'Unrated rating null байна.'; end if;
 else
  if coalesce(p_body->>'rating','') !~ '^[0-9]{3,4}$' then raise exception 'Rating бүхэл тоо байна.'; end if;
  rate:=(p_body->>'rating')::integer;
  if rate not between 800 and 4000 then raise exception 'Rating 800–4000 хүрээнд байна.'; end if;
  if coalesce(p_body->>'ratingKind','') not in ('official','estimated') or (p_body->>'ratingKind'='official' and p_body->>'source'<>'Codeforces') then raise exception 'Rating-ийн төрөл буруу байна.'; end if;
 end if;
 if jsonb_typeof(p_body->'priority') is distinct from 'boolean' then raise exception 'Priority сонголт буруу байна.'; end if;
 if coalesce(p_body->>'level','Practice') not in ('Practice','Interactive') then raise exception 'Төрөл буруу байна.'; end if;
 if jsonb_typeof(p_body->'tags') is distinct from 'array' then raise exception 'Tags array шаардлагатай.'; end if;
 if jsonb_array_length(p_body->'tags') not between 1 and 20 then raise exception '1–20 tag оруулна уу.'; end if;
 for tag in select value from jsonb_array_elements(p_body->'tags') loop
  if jsonb_typeof(tag)<>'string' or (tag#>>'{}') !~ '^[a-zA-Z0-9 +/&()_-]{1,50}$' then raise exception 'English tag бүр 1–50 тэмдэгт байна.'; end if;
 end loop;
 for hints in select coalesce(p_body->'hints','[]'::jsonb) union all select coalesce(p_body->'hintsEn','[]'::jsonb) loop
  if jsonb_typeof(hints) is distinct from 'array' then raise exception 'Hints array шаардлагатай.'; end if;
  if jsonb_array_length(hints) not in (0,3) then raise exception 'Hint-гүй эсвэл хэл тус бүрд 3 hint байна.'; end if;
  for h in select value from jsonb_array_elements(hints) loop
   if jsonb_typeof(h)<>'string' or nullif(btrim(h#>>'{}'),'') is null or length(h#>>'{}')>3000 then raise exception 'Hint бүр 1–3000 тэмдэгт байна.'; end if;
  end loop;
 end loop;
 if jsonb_array_length(coalesce(p_body->'hints','[]'::jsonb))<>jsonb_array_length(coalesce(p_body->'hintsEn','[]'::jsonb)) then raise exception 'Хоёр хэлний hint-ийн тоо ижил байна.'; end if;
 if length(coalesce(p_body->>'lesson',''))>2000 then raise exception 'Тайлбар хэт урт байна.'; end if;
 if p_body ? 'ratingSource' and not public.valid_task_url(p_body->>'ratingSource') then raise exception 'Rating source HTTPS URL шаардлагатай.'; end if;
 if p_body ? 'sourceTags' then
  if jsonb_typeof(p_body->'sourceTags') is distinct from 'array' then raise exception 'Source tags array шаардлагатай.'; end if;
  if jsonb_array_length(p_body->'sourceTags')>20 then raise exception 'Source tags хэт олон байна.'; end if;
  for tag in select value from jsonb_array_elements(p_body->'sourceTags') loop
   if jsonb_typeof(tag)<>'string' or (tag#>>'{}') !~ '^[a-zA-Z0-9 +/&()_*-]{1,50}$' then raise exception 'Source tag буруу байна.'; end if;
  end loop;
 end if;
 foreach field in array array['sourceId','sourceCategory','verifiedAt','difficultyCategory','ratingBasis','ratingConfidence','ratingEstimatedAt','ratingSource','ratingVerifiedAt'] loop
  if p_body ? field and (jsonb_typeof(p_body->field) is distinct from 'string' or length(p_body->>field)>500) then raise exception 'Metadata талбар буруу: %',field; end if;
 end loop;
 return p_body;
end;
$function$
;
commit;
