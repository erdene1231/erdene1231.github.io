-- Owner-only semantic inverse for publication of the exact compact native
-- table format. It never rewrites the canonical diagram or loads any data.
-- The surrounding reviewed publication proposal supplies transaction guards.
create function study_private.project_tutorial_native_semantic_table(p_native jsonb)
returns jsonb language plpgsql immutable security invoker set search_path='' as $function$
declare
 board jsonb; shape jsonb; meta jsonb; frame jsonb;
 source jsonb; formatting jsonb; presentation jsonb:='{}';
 colors jsonb; sizes jsonb; headers jsonb; style_map jsonb; style_value jsonb;
 ordered jsonb; item jsonb; property text; address text; col text;
 coordinate_row integer; coordinate_col integer;
begin
 -- Deliberately narrower than generic valid Graph Studio documents. No
 -- invisible objects, extra style/layout fields, captions or unreviewed
 -- semantic templates may silently disappear from an old reader.
 if jsonb_typeof(p_native) is distinct from 'object'
    or octet_length(p_native::text)>100000
    or p_native-array['type','kind','key','nodes','edges','edgeStyles','shapesOnly','artboard','shapes','lessonGrid']<>'{}'::jsonb
    or p_native->>'type' is distinct from 'diagram' or p_native->>'kind' is distinct from 'graph'
    or p_native->'shapesOnly' is distinct from 'true'::jsonb
    or (p_native->'nodes')::text is distinct from '[{"id":"1","label":"1","x":50,"y":50}]'::jsonb::text
    or p_native->'edges' is distinct from '[]'::jsonb or p_native->'edgeStyles' is distinct from '[]'::jsonb
    or (p_native ? 'key' and jsonb_typeof(p_native->'key') is distinct from 'string')
    or jsonb_typeof(p_native->'shapes') is distinct from 'array' then return null; end if;
 if jsonb_array_length(p_native->'shapes')<>1 then return null; end if;
 board:=p_native->'artboard'; shape:=p_native#>'{shapes,0}'; meta:=p_native->'lessonGrid';
 if jsonb_typeof(board) is distinct from 'object' or board-array['width','height']<>'{}'::jsonb
    or jsonb_typeof(shape) is distinct from 'object'
    or shape-array['type','x','y','w','h','rows','merges','cellColors','cellFontSizes','colLabels','colLabelFontSizes']<>'{}'::jsonb
    or shape->>'type' is distinct from 'table'
    or jsonb_typeof(meta) is distinct from 'object'
    or meta-array['version','kind','frame','presentation']<>'{}'::jsonb
    or (meta->'version')::text is distinct from '1' or meta->>'kind' is distinct from 'table'
    or jsonb_typeof(shape->'rows') is distinct from 'array'
    or jsonb_typeof(shape->'colLabels') is distinct from 'array'
    or jsonb_typeof(shape->'merges') is distinct from 'array' then return null; end if;
 -- Every native number in the frame must agree *as raw PostgreSQL JSONB
 -- text*, not merely numeric equality (which ignores decimal scale).
 frame:=jsonb_build_array(board->'width',board->'height',shape->'x',shape->'y',shape->'w',shape->'h');
 if (meta->'frame')::text is distinct from frame::text then return null; end if;
 if jsonb_array_length(shape->'rows') not between 1 and 20
    or jsonb_array_length(shape->'colLabels') not between 1 and 8 then return null; end if;
 perform public.validate_tutorial_extended_block(p_native);
 source:=jsonb_build_object('type','table','headers',shape->'colLabels','rows',shape->'rows');
 if p_native ? 'key' then source:=source||jsonb_build_object('key',p_native->'key'); end if;
 formatting:=meta->'presentation';
 if meta ? 'presentation' and (jsonb_typeof(formatting) is distinct from 'object'
    or formatting-array['colors','merges','fontSizes']<>'{}'::jsonb
    or (formatting ? 'merges' and formatting->'merges' is distinct from 'true'::jsonb)) then return null; end if;
 colors:=coalesce(shape->'cellColors','{}'::jsonb);
 sizes:=coalesce(shape->'cellFontSizes','{}'::jsonb);
 headers:=coalesce(shape->'colLabelFontSizes','{}'::jsonb);
 -- Native optional maps, when present, must contain values. An empty map
 -- would be dropped by the exact reviewed forward matcher.
 if (shape ? 'cellColors' and colors='{}'::jsonb)
    or (shape ? 'cellFontSizes' and sizes='{}'::jsonb)
    or (shape ? 'colLabelFontSizes' and headers='{}'::jsonb) then return null; end if;
 for col,style_value in select key,value from jsonb_each(headers) loop
  sizes:=sizes||jsonb_build_object('-1,'||col,style_value);
 end loop;
 foreach property in array array['colors','fontSizes'] loop
  style_map:=case when property='colors' then colors else sizes end;
  if formatting ? property then
   if jsonb_typeof(formatting->property) is distinct from 'array' then return null; end if;
   if jsonb_array_length(formatting->property)<>(select count(*) from jsonb_object_keys(style_map)) then return null; end if;
   ordered:='[]'::jsonb;
   for item in select value from jsonb_array_elements(formatting->property) loop
    address:=item#>>'{}';
    if not (style_map ? address) or jsonb_typeof(item) is distinct from 'string' then return null; end if;
    coordinate_row:=split_part(address,',',1)::integer;coordinate_col:=split_part(address,',',2)::integer;
    -- Copy JSONB values (and their numeric tokens) directly. Never serialize
    -- through a float or rebuild authored colors/fonts from model defaults.
    ordered:=ordered||jsonb_build_array(jsonb_build_object('row',coordinate_row,'col',coordinate_col,
     case when property='colors' then 'color' else 'size' end,style_map->address));
   end loop;
   presentation:=presentation||jsonb_build_object(property,ordered);
  elsif style_map<>'{}'::jsonb then return null; end if;
 end loop;
 if formatting ? 'merges' then
  ordered:='[]'::jsonb;
  for item in select value from jsonb_array_elements(shape->'merges') loop
   ordered:=ordered||jsonb_build_array(jsonb_build_object('row',item->0,'col',item->1,'rowSpan',item->2,'colSpan',item->3));
  end loop;
  presentation:=presentation||jsonb_build_object('merges',ordered);
 elsif jsonb_array_length(shape->'merges')>0 then return null; end if;
 if meta ? 'presentation' then source:=source||jsonb_build_object('gridPresentation',presentation); end if;
 -- Validate the actual projected legacy block using its existing body
 -- validator, including its eight-column limit, non-empty cells and
 -- headers, style ranges, merge bounds and duplicate checks. This wrapper
 -- is synthetic and never persisted or read from an existing lesson.
 perform public.validate_tutorial_body('semantic-table-projection',jsonb_build_object(
  'id','semantic-table-projection','levelKey','beginner','order',1,'title','Semantic table projection',
  'sections',jsonb_build_array(jsonb_build_object('blocks',jsonb_build_array(source)))));
 -- Reuse the exact already-reviewed forward mapping, including MathJax
 -- delimiter compatibility, style order, merged-cell and font-size
 -- parity, and the exact canonical object/layout allowlist. Do not infer
 -- a fallback if edited presentation metadata has not been synchronized.
 if study_private.tutorial_reader_conversion_matches(source,p_native) is distinct from true then return null; end if;
 return source;
exception when data_exception then
 -- Existing format validators reject malformed/unsupported input with
 -- SQLSTATE 22023; do not catch permission or missing/schema errors.
 return null;
end;
$function$;
alter function study_private.project_tutorial_native_semantic_table(jsonb) owner to postgres;
revoke all on function study_private.project_tutorial_native_semantic_table(jsonb) from public,anon,authenticated,service_role;
