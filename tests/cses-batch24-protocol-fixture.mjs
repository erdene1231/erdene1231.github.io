import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync} from 'node:fs';

const protocolPath=process.env.CSES_BATCH24_PROTOCOL_091
  ||new URL('../supabase/091-native-problem-protocol-examples.sql',import.meta.url);
const expectedFingerprint='8c05539bd1994803e9e4ccc0ee869a005443ca8051e6e6124629c86b24d9fb73';
export const protocolAvailable=existsSync(protocolPath);
export const validatorPins=['9414531ec68e16ce9a7c5b1a97dab2c5','6f26fbd142b7b49702c30cf892993756'];

export async function applyProtocol091(db) {
  const protocol=readFileSync(protocolPath);
  assert.equal(createHash('sha256').update(protocol).digest('hex'),expectedFingerprint,
    'fixture must use the exact approved 091 SQL');
  await db.exec(protocol.toString('utf8'));
  const {rows:[{learning,native}]}=await db.query(
    "select md5(pg_get_functiondef('public.validate_learning_problem(jsonb)'::regprocedure)) learning, md5(pg_get_functiondef('public.validate_native_problem_statement(jsonb,jsonb)'::regprocedure)) native"
  );
  assert.deepEqual([learning,native],validatorPins);
}
