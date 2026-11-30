-- Allow bounded embedded raster shapes in existing private saved graphs and tutorials.
-- Existing graph RPC, owner checks, access policies and stored documents are unchanged.
begin;
set local lock_timeout = '5s';
do $guard$
declare
 validator oid:='public.validate_tutorial_extended_block(jsonb)'::regprocedure;
 body text;
 old_parts text[]:=array[
  $edit$ row_count integer; column_count integer; position integer; count_shapes integer; positive boolean;$edit$,
  $edit$      when 'path' then
       fields:=array['type','points','closed','stroke','fill','width','dash'];$edit$,
  $edit$if shape_type in ('rect','pie','bar','table') and ($edit$,
  $edit$     if shape_type='path' then
      if jsonb_typeof(shape->'points')$edit$
 ];
 new_parts text[]:=array[
  $edit$ row_count integer; column_count integer; position integer; count_shapes integer; positive boolean;
 image_count integer:=0; image_total integer:=0; image_url text; image_data text; image_mime text; image_bytes bytea;$edit$,
  $edit$      when 'image' then
       fields:=array['type','x','y','w','h','src','alt','lockAspect'];
       coordinates:=array['x','y','w','h'];
      when 'path' then
       fields:=array['type','points','closed','stroke','fill','width','dash'];$edit$,
  $edit$if shape_type in ('rect','pie','bar','table','image') and ($edit$,
  $edit$     if shape_type='image' then
      if jsonb_typeof(shape->'src') is distinct from 'string'
         or jsonb_typeof(shape->'lockAspect') is distinct from 'boolean'
         or (shape ? 'alt' and (jsonb_typeof(shape->'alt') is distinct from 'string' or char_length(shape->>'alt')>100)) then
       raise exception 'Invalid graph image fields.' using errcode='22023';
      end if;
      image_count:=image_count+1;
      image_url:=shape->>'src';
      image_total:=image_total+octet_length(image_url);
      if image_count>12 or image_total>72000 or octet_length(image_url)>48000 then
       raise exception 'Graph image limit exceeded.' using errcode='22023';
      end if;
      image_mime:=split_part(image_url,';',1);
      image_data:=split_part(image_url,',',2);
      if split_part(image_url,',',1)<>image_mime||';base64'
         or image_mime not in ('data:image/webp','data:image/png','data:image/jpeg')
         or image_url<>image_mime||';base64,'||image_data
         or char_length(image_data)%4<>0
         or image_data collate "C" !~ '^[A-Za-z0-9+/]+={0,2}$' then
       raise exception 'Only embedded PNG, JPEG or WebP raster images are allowed.' using errcode='22023';
      end if;
      image_bytes:=decode(image_data,'base64');
      if image_data<>replace(encode(image_bytes,'base64'),chr(10),'')
         or (image_mime='data:image/png' and substring(image_bytes from 1 for 8)<>decode('89504e470d0a1a0a','hex'))
         or (image_mime='data:image/jpeg' and substring(image_bytes from 1 for 3)<>decode('ffd8ff','hex'))
         or (image_mime='data:image/webp' and (
             substring(image_bytes from 1 for 4)<>decode('52494646','hex') or
             substring(image_bytes from 9 for 4)<>decode('57454250','hex') or
             substring(image_bytes from 13 for 4) not in (decode('56503820','hex'),decode('5650384c','hex'),decode('56503858','hex'))
         )) then
       raise exception 'Graph image does not match its declared raster format.' using errcode='22023';
      end if;
     elsif shape_type='path' then
      if jsonb_typeof(shape->'points')$edit$
 ];
 i integer;
begin
 if auth.uid() is not null or not exists(select 1 from pg_catalog.pg_proc where oid=validator
   and pg_get_userbyid(proowner)='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres}'
   and not prosecdef and provolatile='i' and proconfig=array['search_path=""']
   and md5(pg_get_functiondef(oid))='8610eb1d5150753a7872a576eb6d85fb') then
  raise exception 'Graph images guarded procedure mismatch.';
 end if;
 body:=pg_get_functiondef(validator);
 for i in 1..array_length(old_parts,1) loop
  if length(body)-length(replace(body,old_parts[i],''))<>length(old_parts[i]) then
   raise exception 'Graph images migration lost its exact scope.';
  end if;
  body:=replace(body,old_parts[i],new_parts[i]);
 end loop;
 execute body;
 if not exists(select 1 from pg_catalog.pg_proc where oid=validator
   and pg_get_userbyid(proowner)='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres}'
   and not prosecdef and provolatile='i' and proconfig=array['search_path=""']
   and md5(pg_get_functiondef(oid))='856facccfaf107deb19540a1325e5bf4') then
  raise exception 'Graph images validator authority changed.';
 end if;
end;
$guard$;
do $verify$
declare
 doc jsonb:='{"type":"diagram","kind":"graph","nodes":[{"id":"a","label":"A"}],"edges":[],"shapes":[{"type":"image","x":10,"y":15,"w":30,"h":20,"lockAspect":true,"alt":"Test image","src":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=="}]}';
 invalid text;
begin
 perform public.validate_tutorial_extended_block(doc);
 foreach invalid in array array['https://example.invalid/image.png','data:image/svg+xml;base64,PHN2Zz4=', 'data:image/jpeg;base64,iVBORw0KGgo=', 'data:image/png;base64,iVBORw0KGgp='] loop
  begin
   perform public.validate_tutorial_extended_block(jsonb_set(doc,'{shapes,0,src}',to_jsonb(invalid)));
   raise exception 'Unsafe graph image source was accepted.';
  exception when sqlstate '22023' then null;end;
 end loop;
end;
$verify$;
commit;
