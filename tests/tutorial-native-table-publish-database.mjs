// Disposable synthetic database only: install the actual reviewed v154 base,
// then the exact one-transaction candidate. No network or live data.
import {dualReaderDatabase} from './tutorial-dual-reader-database.mjs';
import {nativeTablePublishProposalSql} from '../tools/build-tutorial-native-table-publish.mjs';
export {fixtureActor} from './tutorial-dual-reader-database.mjs';
export async function installNativeTablePublish(db){await db.exec(nativeTablePublishProposalSql());return db;}
export async function nativeTablePublishDatabase(options={}){
 const db=await dualReaderDatabase(options);
 try{return await installNativeTablePublish(db);}catch(error){await db.close();throw error;}
}
