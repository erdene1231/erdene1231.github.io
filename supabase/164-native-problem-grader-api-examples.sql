-- Allow exact, bilingual grader API traces, independently of stdin/stdout and line protocols.
-- This changes one existing validator; no data, grants, or judge changes.
begin;
set local lock_timeout = '5s';
select pg_catalog.pg_advisory_xact_lock(72483160);
do $guard$ begin
 if md5(pg_get_functiondef('public.validate_native_problem_statement(jsonb,jsonb)'::regprocedure)) is distinct from '6f26fbd142b7b49702c30cf892993756'
 or md5(pg_get_functiondef('public.validate_learning_problem(jsonb)'::regprocedure)) is distinct from '9414531ec68e16ce9a7c5b1a97dab2c5'
 then raise exception '164 reviewed validator baseline differs';end if;
end $guard$;
CREATE OR REPLACE FUNCTION public.validate_native_problem_statement(doc jsonb, provenance jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare version jsonb;section jsonb;field text;d date;mn_samples jsonb;en_samples jsonb;
 protocol boolean; api boolean; api_rows jsonb; api_locales jsonb[]; api_row jsonb; api_actor text; api_event text; api_value text; api_stack text[]; api_depth integer; block jsonb; lines text[]; line text; parts text[]; mode text; scope text; token text; speakers jsonb; actor_mask integer; last_phase integer;
begin
 if doc is null or doc='null'::jsonb then
  if provenance is not null and provenance<>'null'::jsonb then raise exception 'NATIVE_STATEMENT_PROVENANCE_WITHOUT_BODY' using errcode='22023';end if;
  return;
 end if;
 if jsonb_typeof(provenance)is distinct from 'object' or pg_column_size(provenance)>16384 then raise exception 'Statement provenance required, at most16KB'using errcode='22023';end if;
 perform public.validate_tutorial_publication(doc->>'id',doc);
 protocol:=coalesce(doc->>'exampleMode'='protocol-v1',false);
 api:=coalesce(doc->>'exampleMode'='grader-api-v1',false);
 if doc?'exampleMode' and not protocol and not api then raise exception 'Unsupported statement example mode' using errcode='22023';end if;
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
 elsif api then
  if mn_samples is not null or en_samples is not null then
   raise exception 'Grader API traces use tables, not code panels' using errcode='22023';
  end if;
  api_locales:=array[]::jsonb[];
  foreach field in array array['mn','en'] loop
   version:=case when field='mn' then doc else doc#>'{translations,en}' end;
   api_rows:='[]'::jsonb;
   for block in select value from jsonb_array_elements(version#>'{sections,4,blocks}') where value->>'type'='table' loop
    if jsonb_array_length(block->'headers')<>3 or block?'gridPresentation' or jsonb_array_length(block->'rows')<2 then
     raise exception 'Grader API traces require three-column tables' using errcode='22023';
    end if;
    api_stack:=array[]::text[]; api_depth:=0;
    for api_row in select value from jsonb_array_elements(block->'rows') loop
     api_actor:=api_row->>0; api_event:=api_row->>1; api_value:=api_row->>2;
     if api_actor is null or api_actor not in ('grader','program') or api_value is null or length(api_value)>1000 or api_value ~ ('['||chr(1)||'-'||chr(31)||chr(127)||'-'||chr(159)||']') then
      raise exception 'Invalid grader API trace actor or literal' using errcode='22023';
     end if;
     if api_event='call' then
      if api_value !~ '^[A-Za-z_][A-Za-z0-9_]*[(].*[)]$' then
       raise exception 'Grader API call requires a function signature' using errcode='22023';
      end if;
      api_depth:=api_depth+1; api_stack[api_depth]:=api_actor;
     elsif api_event='return' and api_depth>0 and api_stack[api_depth]=api_actor then
      api_depth:=api_depth-1;
     else
      raise exception 'Unbalanced grader API trace' using errcode='22023';
     end if;
    end loop;
    if api_depth<>0 then raise exception 'Unbalanced grader API trace' using errcode='22023';end if;
    api_rows:=api_rows||jsonb_build_array(block->'rows');
   end loop;
   if jsonb_array_length(api_rows) not between 1 and 12 then raise exception 'One to twelve grader API traces required' using errcode='22023';end if;
   api_locales:=array_append(api_locales,api_rows);
  end loop;
  if api_locales[1] is distinct from api_locales[2] then
   raise exception 'Literal grader API traces must match across languages' using errcode='22023';
  end if;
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
end;$function$;
commit;
