-- Add portable artboard dimensions, square nodes, weighted arrows and braces.
-- No rows, tables, grants or policies are changed.
begin;
DO $guard$ BEGIN
 IF auth.uid() IS NOT NULL THEN
   RAISE EXCEPTION '069 requires an unimpersonated migration owner';
 END IF;
 IF NOT EXISTS (
   SELECT 1 FROM pg_proc WHERE oid='public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure
     AND md5(pg_get_functiondef(oid))='bf2b33aa7583ce4d4c937d2d46cdddee'
     AND proacl::text='{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}' AND pg_get_userbyid(proowner)='postgres'
     AND prosecdef IS TRUE AND provolatile='v'
     AND proconfig=ARRAY['search_path=""']
 ) THEN
   RAISE EXCEPTION '069 before guarded procedure mismatch: save_my_studio_graph(uuid,text,jsonb,integer)';
 END IF;
 IF NOT EXISTS (
   SELECT 1 FROM pg_proc WHERE oid='public.validate_tutorial_extended_block(jsonb)'::regprocedure
     AND md5(pg_get_functiondef(oid))='14d91c78bee90d0a497f3b6579337824'
     AND proacl::text='{postgres=X/postgres,service_role=X/postgres}' AND pg_get_userbyid(proowner)='postgres'
     AND prosecdef IS FALSE AND provolatile='i'
     AND proconfig=ARRAY['search_path=""']
 ) THEN
   RAISE EXCEPTION '069 before guarded procedure mismatch: validate_tutorial_extended_block(jsonb)';
 END IF;
END $guard$;
CREATE OR REPLACE FUNCTION public.validate_tutorial_extended_block(b jsonb)
 RETURNS void
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare typ text:=b->>'type';item jsonb;row_value jsonb;cell jsonb;n numeric;ids text[]:='{}';edge jsonb;id text; shape jsonb; shape_type text; fields text[]; coordinates text[]; field text; raw_text text;
begin
 if typ='quiz' then
  perform public.tutorial_require_text(b->'quizId',80);
  if b->>'quizId' !~ '^[a-zA-Z0-9_-]{1,80}$' then raise exception 'Invalid quiz ID.' using errcode='22023';end if;
  perform public.tutorial_require_text(b->'question',4000);
  perform public.tutorial_require_text(b->'explanation',8000);
  if jsonb_typeof(b->'options') is distinct from 'array' then raise exception 'Quiz options must be an array.' using errcode='22023';end if;
  if jsonb_array_length(b->'options') not between 2 and 6 then raise exception 'Quiz requires2-6 options.' using errcode='22023';end if;
  for item in select value from jsonb_array_elements(b->'options') loop
   if jsonb_typeof(item) is distinct from 'object' then raise exception 'Invalid quiz option.' using errcode='22023';end if;
   perform public.tutorial_require_text(item->'id',80);perform public.tutorial_require_text(item->'text',2000);
   id:=item->>'id';if id !~ '^[a-zA-Z0-9_-]{1,80}$' or id=any(ids) then raise exception 'Invalid or duplicate option ID.' using errcode='22023';end if;ids:=array_append(ids,id);
  end loop;
  perform public.tutorial_require_text(b->'answerId',80);
  if not((b->>'answerId')=any(ids)) then raise exception 'Quiz answer must name one option.' using errcode='22023';end if;
 elsif typ='rich' then perform public.validate_tutorial_inline(b->'content');
 elsif typ='heading' then
  perform public.tutorial_require_text(b->'text',200);
  if jsonb_typeof(b->'level') is distinct from 'number' or (b->>'level')::numeric not between 1 and 4 or (b->>'level')::numeric<>trunc((b->>'level')::numeric) then raise exception 'Expected H1-H4.' using errcode='22023';end if;
 elsif typ='divider' then return;
 elsif typ in ('callout','quote') then
  if b ? 'content' then perform public.validate_tutorial_inline(b->'content');else perform public.tutorial_require_text(b->'text',40000);end if;
  if b ? 'title' and (jsonb_typeof(b->'title')<>'string' or length(b->>'title')>200) then raise exception 'Invalid callout title.' using errcode='22023';end if;
  if typ='callout' and coalesce(b->>'tone','') not in ('note','important','warning','example','proof','observation','complexity','mistake') then raise exception 'Invalid callout tone.' using errcode='22023';end if;
 elsif typ='checklist' then
  if jsonb_typeof(b->'items') is distinct from 'array' then raise exception 'Invalid checklist.' using errcode='22023';end if;
  if jsonb_array_length(b->'items') not between 1 and 100 then raise exception 'Invalid checklist size.' using errcode='22023';end if;
  for item in select value from jsonb_array_elements(b->'items') loop
   perform public.tutorial_require_text(item->'text',8000);if jsonb_typeof(item->'checked') is distinct from 'boolean' then raise exception 'Invalid checklist state.' using errcode='22023';end if;
  end loop;
 elsif typ='image' then
  perform public.tutorial_require_text(b->'alt',500);
  if not coalesce(((coalesce(b->>'path','') ~ '^[a-z0-9-]{1,80}/[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$' and not(b?'assetPath')) or
   (coalesce(b->>'path','')='' and jsonb_typeof(b->'assetPath')='string' and b->>'assetPath'=any(array['tutorial-assets/cpp-environment/cpp-extension.webp','tutorial-assets/cpp-environment/msys2-toolchain.webp','tutorial-assets/cpp-environment/devcpp-historical.webp']))),false)
   or coalesce(b->>'align','') not in ('left','center','right') then raise exception 'Invalid image reference.' using errcode='22023';end if;
  if jsonb_typeof(b->'width') is distinct from 'number' or (b->>'width')::numeric not between 20 and 100 or (b->>'width')::numeric<>trunc((b->>'width')::numeric) then raise exception 'Image width must be 20-100 percent.' using errcode='22023';end if;
 elsif typ='problem' then
  if coalesce(b->>'problemKey','') !~ '^([1-9][0-9]{0,15}|[a-zA-Z0-9 ._-]+\|[a-zA-Z0-9_/-]+)$' then raise exception 'Invalid embedded problem.' using errcode='22023';end if;
 elsif typ='tutorial' then
  if coalesce(b->>'tutorialId','') !~ '^[a-z0-9-]{1,80}$' then raise exception 'Invalid embedded tutorial.' using errcode='22023';end if;
 elsif typ='diagram' then
  if coalesce(b->>'kind','') not in ('array','dp','graph','tree') then raise exception 'Invalid diagram type.' using errcode='22023';end if;

  if b ? 'artboard' then
   shape:=b->'artboard';
   if b->>'kind' not in ('graph','tree') or jsonb_typeof(shape) is distinct from 'object'
      or (shape-array['width','height','font','fontSize']) <> '{}'::jsonb then
    raise exception 'Invalid graph artboard.' using errcode='22023';
   end if;
   foreach field in array array['width','height','fontSize'] loop
    if field='fontSize' and not (shape ? field) then continue;end if;
    if jsonb_typeof(shape->field) is distinct from 'number' then raise exception 'Invalid graph artboard number.' using errcode='22023';end if;
    n:=(shape->>field)::numeric;
    if (field='width' and (n<240 or n>1600 or n<>trunc(n)))
       or (field='height' and (n<160 or n>1200 or n<>trunc(n)))
       or (field='fontSize' and n not between 8 and 72) then
     raise exception 'Graph artboard dimension or font size is out of bounds.' using errcode='22023';
    end if;
   end loop;
   if shape ? 'font' and (jsonb_typeof(shape->'font') is distinct from 'string' or shape->>'font' not in ('serif','sans')) then
    raise exception 'Invalid graph artboard font.' using errcode='22023';
   end if;
  end if;

  -- Independent drawing overlays are allowed only on graph/tree diagrams.
  if b ?| array['shapes','shapesOnly'] then
   if coalesce(b->>'kind','') not in ('graph','tree') or
      (b ? 'shapesOnly' and jsonb_typeof(b->'shapesOnly') is distinct from 'boolean') then
    raise exception 'Invalid graph annotation mode.' using errcode='22023';
   end if;
   if b ? 'shapes' then
    if jsonb_typeof(b->'shapes') is distinct from 'array' then
     raise exception 'Graph shapes must be an array.' using errcode='22023';
    end if;
    if jsonb_array_length(b->'shapes')>60 then
     raise exception 'Graph shape limit is 60.' using errcode='22023';
    end if;
    for shape in select value from jsonb_array_elements(b->'shapes') loop
     if jsonb_typeof(shape) is distinct from 'object' then
      raise exception 'Invalid graph shape.' using errcode='22023';
     end if;
     shape_type:=shape->>'type';
     case shape_type
      when 'line' then
       fields:=array['type','x1','y1','x2','y2','stroke','width','dash','arrow'];
       coordinates:=array['x1','y1','x2','y2'];
      when 'brace' then
       fields:=array['type','x1','y1','x2','y2','stroke','width','depth'];
       coordinates:=array['x1','y1','x2','y2'];
      when 'rect' then
       fields:=array['type','x','y','w','h','radius','stroke','fill','width','dash','text','textColor'];
       coordinates:=array['x','y','w','h'];
      when 'text' then
       fields:=array['type','x','y','text','textColor','size','italic'];
       coordinates:=array['x','y'];
      else raise exception 'Unknown graph shape kind.' using errcode='22023';
     end case;
     if shape-fields <> '{}'::jsonb then raise exception 'Unknown graph shape fields.' using errcode='22023';end if;
     foreach field in array coordinates loop
      if jsonb_typeof(shape->field) is distinct from 'number' then
       raise exception 'Missing or invalid shape coordinate.' using errcode='22023';
      end if;
      n:=(shape->>field)::numeric;
      if n not between 0 and 100 then raise exception 'Shape coordinates must be 0–100.' using errcode='22023';end if;
     end loop;
     if shape_type='rect' and (
       (shape->>'w')::numeric < 1 or (shape->>'h')::numeric < 1
       or (shape->>'x')::numeric+(shape->>'w')::numeric>100.000001
       or (shape->>'y')::numeric+(shape->>'h')::numeric>100.000001
      ) then raise exception 'Rectangle must fit in the drawing area.' using errcode='22023';end if;
     foreach field in array array['stroke','fill','textColor'] loop
      if shape ? field and (jsonb_typeof(shape->field) is distinct from 'string' or (shape->>field) !~ '^#[0-9A-Fa-f]{6}$') then
       raise exception 'Invalid shape color.' using errcode='22023';
      end if;
     end loop;
     if shape ? 'italic' and jsonb_typeof(shape->'italic') is distinct from 'boolean' then
      raise exception 'Invalid graph shape italic option.' using errcode='22023';
     end if;
     foreach field in array array['width','radius','size','depth'] loop
      if shape ? field then
       if jsonb_typeof(shape->field) is distinct from 'number' then
        raise exception 'Invalid graph shape style value.' using errcode='22023';
       end if;
       n:=(shape->>field)::numeric;
       if (field='width' and n not between 1 and 12) or (field='radius' and n not between 0 and 50)
          or (field='size' and n not between 8 and 36) or (field='depth' and n not between 1 and 30) then
        raise exception 'Graph shape style is out of bounds.' using errcode='22023';
       end if;
      end if;
     end loop;
     if shape ? 'dash' and (jsonb_typeof(shape->'dash') is distinct from 'string' or (shape->>'dash') not in ('solid','dash','dot')) then
      raise exception 'Invalid shape stroke pattern.' using errcode='22023';
     end if;
     if shape ? 'arrow' and (jsonb_typeof(shape->'arrow') is distinct from 'string' or (shape->>'arrow') not in ('none','end','both')) then
      raise exception 'Invalid shape arrow.' using errcode='22023';
     end if;
     if shape_type='text' or shape ? 'text' then
      if jsonb_typeof(shape->'text') is distinct from 'string' then
       raise exception 'Invalid graph shape text.' using errcode='22023';
      end if;
      raw_text:=shape->>'text';
      if char_length(raw_text)>100 or (shape_type='text' and raw_text !~ '[^[:space:]]') then
       raise exception 'Invalid graph shape text size.' using errcode='22023';
      end if;
      -- JS's length counts UTF-16 code units; a non-BMP scalar consumes two.
      if char_length(raw_text)+(select count(*) from regexp_split_to_table(raw_text,'') as scalar(ch) where ascii(ch)>65535)>100 then
       raise exception 'Graph shape text is too long.' using errcode='22023';
      end if;
     end if;
    end loop;
   end if;
  end if;
  if b->>'kind' in ('array','dp') then
   if jsonb_typeof(b->'rows') is distinct from 'array' then raise exception 'Invalid diagram rows.' using errcode='22023';end if;
   if jsonb_array_length(b->'rows') not between 1 and 20 then raise exception 'Invalid diagram row count.' using errcode='22023';end if;
   for row_value in select value from jsonb_array_elements(b->'rows') loop
    if jsonb_typeof(row_value) is distinct from 'array' then raise exception 'Invalid diagram row.' using errcode='22023';end if;
    if jsonb_array_length(row_value) not between 1 and 30 then raise exception 'Invalid diagram cells.' using errcode='22023';end if;
    for cell in select value from jsonb_array_elements(row_value) loop perform public.tutorial_require_text(cell,500);end loop;
   end loop;
  else
   if jsonb_typeof(b->'nodes') is distinct from 'array' or jsonb_typeof(b->'edges') is distinct from 'array' then raise exception 'Invalid graph diagram.' using errcode='22023';end if;
   if jsonb_array_length(b->'nodes') not between 1 and 32 or jsonb_array_length(b->'edges')>100 then raise exception 'Graph diagram too large.' using errcode='22023';end if;
   for item in select value from jsonb_array_elements(b->'nodes') loop
    perform public.tutorial_require_text(item->'id',50);perform public.tutorial_require_text(item->'label',500);id:=item->>'id';if id=any(ids) then raise exception 'Duplicate diagram node.' using errcode='22023';end if;ids:=array_append(ids,id);
    if item ? 'form' and (jsonb_typeof(item->'form') is distinct from 'string' or item->>'form' not in ('circle','square')) then
     raise exception 'Invalid graph node form.' using errcode='22023';
    end if;
    if item ? 'size' then
     if jsonb_typeof(item->'size') is distinct from 'number' then raise exception 'Invalid graph node size.' using errcode='22023';end if;
     if (item->>'size')::numeric not between 8 and 200 then raise exception 'Graph node size is out of bounds.' using errcode='22023';end if;
    end if;
    foreach id in array array['x','y'] loop
     if item ? id then
      if jsonb_typeof(item->id) is distinct from 'number' then raise exception 'Invalid diagram coordinate.' using errcode='22023';end if;n:=(item->>id)::numeric;if n not between 0 and 100 then raise exception 'Diagram coordinates must be 0-100.' using errcode='22023';end if;
     end if;
    end loop;
   end loop;
   -- Existing edge validation remains in place. Apply the extra style contract
   -- to the same metadata in tutorial and Library documents.
   if jsonb_typeof(b->'edgeStyles')='array' then
    for item in select value from jsonb_array_elements(b->'edgeStyles') loop
     if item ? 'width' then
      if jsonb_typeof(item->'width') is distinct from 'number' then raise exception 'Invalid graph edge width.' using errcode='22023';end if;
      if (item->>'width')::numeric not between 1 and 12 then raise exception 'Graph edge width is out of bounds.' using errcode='22023';end if;
     end if;
     if item ? 'arrowhead' and (jsonb_typeof(item->'arrowhead') is distinct from 'string' or item->>'arrowhead' not in ('open','solid')) then
      raise exception 'Invalid graph edge arrowhead.' using errcode='22023';
     end if;
    end loop;
   end if;
   for edge in select value from jsonb_array_elements(b->'edges') loop
    if jsonb_typeof(edge) is distinct from 'array' then raise exception 'Invalid diagram edge.' using errcode='22023';end if;
    if jsonb_array_length(edge)<>2 or not ((edge->>0)=any(ids)) or not ((edge->>1)=any(ids)) then raise exception 'Unknown diagram node.' using errcode='22023';end if;
   end loop;
  end if;
  if b ? 'highlights' then
   if jsonb_typeof(b->'highlights') is distinct from 'array' or jsonb_array_length(b->'highlights')>100 then raise exception 'Invalid highlights.' using errcode='22023';end if;
   for item in select value from jsonb_array_elements(b->'highlights') loop perform public.tutorial_require_text(item,50);end loop;
  end if;
 else raise exception 'Unsupported tutorial block type.' using errcode='22023';
 end if;
 if b ? 'caption' and (jsonb_typeof(b->'caption')<>'string' or length(b->>'caption')>2000) then raise exception 'Invalid caption.' using errcode='22023';end if;
end;
$function$;
CREATE OR REPLACE FUNCTION public.save_my_studio_graph(p_id uuid, p_name text, p_document jsonb, p_revision integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor uuid := auth.uid(); title text := pg_catalog.btrim(p_name);
  saved_id uuid; style jsonb; item jsonb; field text;
begin
  if actor is null then raise exception 'Sign in to use the graph library.' using errcode='42501'; end if;
  if title is null or char_length(title) not between 1 and 100 then
    raise exception 'Graph name must contain 1–100 characters.' using errcode='22023';
  end if;
  if p_document is null or jsonb_typeof(p_document) is distinct from 'object'
     or p_document->>'type' is distinct from 'diagram' or coalesce(p_document->>'kind','') not in ('graph','tree')
     or octet_length(p_document::text) > 100000 then
    raise exception 'Invalid graph document or document exceeds 100 KB.' using errcode='22023';
  end if;
  if p_document ? 'directed' and jsonb_typeof(p_document->'directed') is distinct from 'boolean' then
    raise exception 'Invalid default graph direction.' using errcode='22023';
  end if;
  if p_document - array['type','kind','directed','nodes','edges','edgeStyles','highlights','caption','shapes','shapesOnly','artboard'] <> '{}'::jsonb then
    raise exception 'Unknown graph fields.' using errcode='22023';
  end if;
  perform public.validate_tutorial_extended_block(p_document);
  for item in select value from jsonb_array_elements(p_document->'nodes') loop
    if jsonb_typeof(item) is distinct from 'object'
       or item - array['id','label','x','y','color','textColor','annotation','annotationColor','annotationDx','annotationDy','form','size'] <> '{}'::jsonb then
      raise exception 'Invalid graph node.' using errcode='22023';
    end if;
    foreach field in array array['color','textColor','annotationColor'] loop
      if item ? field and (jsonb_typeof(item->field) is distinct from 'string' or (item->>field) !~ '^#[0-9A-Fa-f]{6}$') then
        raise exception 'Invalid graph node color.' using errcode='22023';
      end if;
    end loop;
    if item ? 'annotation' and (jsonb_typeof(item->'annotation') is distinct from 'string' or char_length(item->>'annotation') > 100) then
      raise exception 'Invalid graph node annotation.' using errcode='22023';
    end if;
    foreach field in array array['annotationDx','annotationDy'] loop
      if item ? field then
        if jsonb_typeof(item->field) is distinct from 'number' then raise exception 'Invalid graph annotation offset.' using errcode='22023'; end if;
        if abs((item->>field)::numeric) > 100 then raise exception 'Invalid graph annotation offset.' using errcode='22023'; end if;
      end if;
    end loop;
  end loop;
  for item in select value from jsonb_array_elements(p_document->'edges') loop
    if jsonb_typeof(item->0) is distinct from 'string' or jsonb_typeof(item->1) is distinct from 'string' then
      raise exception 'Invalid graph endpoint.' using errcode='22023';
    end if;
  end loop;
  if p_document ? 'edgeStyles' then
    if jsonb_typeof(p_document->'edgeStyles') is distinct from 'array' then
      raise exception 'Invalid edge styles.' using errcode='22023';
    end if;
    if jsonb_array_length(p_document->'edgeStyles') > jsonb_array_length(p_document->'edges') then
      raise exception 'Invalid edge styles.' using errcode='22023';
    end if;
    for style in select value from jsonb_array_elements(p_document->'edgeStyles') loop
      if jsonb_typeof(style) is distinct from 'object'
        or style - array['direction','label','color','labelDx','labelDy','width','arrowhead'] <> '{}'::jsonb then
        raise exception 'Invalid edge style.' using errcode='22023';
      end if;
      if style ? 'direction' and (jsonb_typeof(style->'direction') is distinct from 'string'
          or (style->>'direction') not in ('forward','reverse','both','none')) then
        raise exception 'Invalid edge direction.' using errcode='22023';
      end if;
      if style ? 'color' and (jsonb_typeof(style->'color') is distinct from 'string' or (style->>'color') !~ '^#[0-9A-Fa-f]{6}$') then
        raise exception 'Invalid graph edge color.' using errcode='22023';
      end if;
      if style ? 'label' and (jsonb_typeof(style->'label') is distinct from 'string' or char_length(style->>'label') > 100) then
        raise exception 'Invalid graph edge label.' using errcode='22023';
      end if;
      foreach field in array array['labelDx','labelDy'] loop
        if style ? field then
          if jsonb_typeof(style->field) is distinct from 'number' then raise exception 'Invalid graph edge label offset.' using errcode='22023'; end if;
          if abs((style->>field)::numeric) > 100 then raise exception 'Invalid graph edge label offset.' using errcode='22023'; end if;
        end if;
      end loop;
    end loop;
  end if;
  if p_id is null then
    if p_revision is distinct from 0 then raise exception 'Invalid initial revision.' using errcode='22023'; end if;
    -- Serialize creation for this owner only so concurrent saves cannot exceed the cap.
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text, 425817));
    if (select count(*) from study_private.graph_studio_documents g where g.owner_id=actor) >= 100 then
      raise exception 'Graph library limit is 100 graphs per account.' using errcode='22023';
    end if;
    insert into study_private.graph_studio_documents(owner_id,name,document) values(actor,title,p_document)
      returning id into saved_id;
  else
    if p_revision is null or p_revision < 1 then raise exception 'Invalid graph revision.' using errcode='22023'; end if;
    update study_private.graph_studio_documents g
      set name=title, document=p_document, revision=g.revision+1, updated_at=pg_catalog.clock_timestamp()
      where g.owner_id=actor and g.id=p_id and g.revision=p_revision returning g.id into saved_id;
    if not found then
      if exists(select 1 from study_private.graph_studio_documents g where g.owner_id=actor and g.id=p_id) then
        raise exception 'Graph changed; reopen it before saving.' using errcode='40001';
      end if;
      raise exception 'Saved graph not found.' using errcode='P0002';
    end if;
  end if;
  return public.get_my_studio_graph(saved_id);
end;
$function$;
DO $verify$ BEGIN
 IF NOT EXISTS (
   SELECT 1 FROM pg_proc WHERE oid='public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure
     AND md5(pg_get_functiondef(oid))='eb9d3069544f77dfe219104f7573da01'

     AND proacl::text='{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}' AND pg_get_userbyid(proowner)='postgres'
     AND prosecdef IS TRUE AND provolatile='v'
     AND proconfig=ARRAY['search_path=""']
 ) THEN
   RAISE EXCEPTION '069 after guarded procedure mismatch: save_my_studio_graph(uuid,text,jsonb,integer)';
 END IF;
 IF NOT EXISTS (
   SELECT 1 FROM pg_proc WHERE oid='public.validate_tutorial_extended_block(jsonb)'::regprocedure
     AND md5(pg_get_functiondef(oid))='b0751dc115f003d185004af917664ed3'

     AND proacl::text='{postgres=X/postgres,service_role=X/postgres}' AND pg_get_userbyid(proowner)='postgres'
     AND prosecdef IS FALSE AND provolatile='i'
     AND proconfig=ARRAY['search_path=""']
 ) THEN
   RAISE EXCEPTION '069 after guarded procedure mismatch: validate_tutorial_extended_block(jsonb)';
 END IF;
 perform public.validate_tutorial_extended_block('{"type":"diagram","kind":"graph","nodes":[{"id":"canvas","label":"canvas","x":50,"y":50}],"edges":[],"shapesOnly":true,"shapes":[{"type":"line","x1":0,"y1":0,"x2":100,"y2":100,"dash":"dash","arrow":"end"},{"type":"rect","x":80,"y":85,"w":20,"h":15,"radius":25,"text":"N","textColor":"#ffffff"},{"type":"text","x":5,"y":12,"text":"Орой","size":14}]}'::jsonb);
 perform public.validate_tutorial_extended_block('{"type":"diagram","kind":"graph","artboard":{"width":989,"height":571,"font":"serif","fontSize":30},"nodes":[{"id":"a","label":"a","form":"square","size":50},{"id":"b","label":"b","form":"circle","size":87}],"edges":[["a","b"]],"edgeStyles":[{"direction":"forward","width":5,"arrowhead":"open"}],"shapes":[{"type":"brace","x1":4,"y1":85,"x2":96,"y2":85,"width":4,"depth":7},{"type":"text","x":5,"y":92,"text":"a","italic":true}]}'::jsonb);
END $verify$;
commit;
