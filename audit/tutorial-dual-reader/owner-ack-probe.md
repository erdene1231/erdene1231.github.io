# Owner check of deployed tutorial reader responses

After installing the reviewed reader proposal, use a known published lesson and the existing project's public credentials to check which representation the gateway actually served. The lesson can have identical content in both representations. The server declares its choice in the response header `X-Erdene-Tutorial-Reader-Mode`.

### Public HTTP receipt

Set `SUPABASE_URL` to the existing HTTPS project origin, `SUPABASE_ANON_KEY` to the project's existing publishable or anonymous key, and `TUTORIAL_PUBLIC_ID` to a known published lesson slug in the owner's environment. From the checkout, write the receipt to a new local file.

```sh
node tools/verify-tutorial-reader-ack.mjs > tutorial-reader-ack.json
```

The probe sends twelve public reads with `Origin: https://erdeneclub.com`. It exercises GET and POST on both `get_tutorials()` and `get_published_tutorial(text)`. For each combination the request header is absent, exactly `canonical-v1`, or unrecognized. The expected response modes are `legacy`, `canonical-v1`, and `legacy` respectively.

A successful run returns exit code zero and a JSON receipt with the UTC completion time and twelve case results. Each case requires HTTP 200, the expected acknowledgment, the known public lesson in the response, and `Cache-Control: no-store`. The receipt records the verified `Vary` dimensions `Accept`, `Prefer`, `Range`, `Origin` and `x-erdene-tutorial-reader` in lowercase, or a single `*`. It omits the project URL, lesson ID, credentials and bodies. A failed run exits nonzero and emits a short diagnostic to stderr. An empty redirected file is a failed check.

This receipt verifies forwarding and response headers on the hosted public HTTP path. Browser CORS preflight is a separate deployment check. The browser reader negotiates using the request header and can render either successful representation. JavaScript access to the response acknowledgment is unnecessary.

### Optional direct SQL diagnosis

When investigating a failed HTTP receipt, use an existing authorized SQL session and its current identity. The following read-only checks distinguish the database's choice from the gateway's forwarding behavior. They require no additional grants, role changes or JWT. Completing the SQL checks does not produce an HTTP receipt.

Use a fresh read-only transaction for **each RPC and each selector**, six transactions in total. In psql, set `public_lesson_id` to the same known published slug. For the three selector cases use the following values.

| `request.headers` text | psql `expected_mode` |
| --- | --- |
| `{}` | `legacy` |
| `{"x-erdene-tutorial-reader":"unrecognized-v1"}` | `legacy` |
| `{"x-erdene-tutorial-reader":"canonical-v1"}` | `canonical-v1` |

This example checks the list under the absent selector. Replace the settings for the other two cases. For the single RPC, substitute the commented SELECT for the list SELECT. The first query only reports whether the expected public result is present.

```sql
\set expected_mode 'legacy'
BEGIN READ ONLY;
SET LOCAL request.headers = '{}';
SET LOCAL response.headers = '[]';

SELECT public.get_tutorials() @> jsonb_build_array(
  jsonb_build_object('body', jsonb_build_object('id', :'public_lesson_id'::text)))
  AS known_public_result;
-- For the single RPC use this instead:
-- SELECT coalesce(public.get_published_tutorial(:'public_lesson_id') #>> '{body,id}'
--                 = :'public_lesson_id', false) AS known_public_result;

WITH headers AS (
  SELECT lower(h.key) AS name, h.value
  FROM jsonb_array_elements(current_setting('response.headers')::jsonb) AS a(item)
  CROSS JOIN LATERAL jsonb_each_text(a.item) AS h
)
SELECT
  (SELECT count(*) = 1 AND coalesce(bool_and(value = :'expected_mode'), false)
     FROM headers WHERE name = 'x-erdene-tutorial-reader-mode') AS ack_ok,
  (SELECT count(*) = 1 AND coalesce(bool_and(lower(trim(value)) = 'no-store'), false)
     FROM headers WHERE name = 'cache-control') AS no_store_ok,
  (SELECT count(*) = 1 AND coalesce(bool_and(trim(value) = '*' OR
    (NOT ('*' = ANY(regexp_split_to_array(lower(trim(value)), '\s*,\s*'))) AND
     ARRAY['accept','prefer','range','origin','x-erdene-tutorial-reader']
       <@ regexp_split_to_array(lower(trim(value)), '\s*,\s*'))), false)
     FROM headers WHERE name = 'vary') AS vary_ok;
ROLLBACK;
```

All four booleans should be true for each case. A passing database check alongside a failing HTTP probe directs investigation to the gateway or shared cache before a conversion is reviewed.
