// Cache only the authorized group overview, never the response or its access flags.
export function createGroupSummaryCache({ttl=30_000,limit=16,now=()=>performance.now()}={}) {
    let owner=null;
    const entries=new Map();
    return {
        scope(id) {
            if(owner!==id){entries.clear();owner=id;}
        },
        clear(){entries.clear();},
        get(key) {
            if(!owner)return null;
            const time=now();
            for(const [id,item] of entries){
                if(item.until<=time){entries.delete(id);continue;}
                if(id===key||item.slug===key)return {...item.overview};
            }
            return null;
        },
        drop(key) {
            for(const [id,item] of entries) if(id===key||item.slug===key)entries.delete(id);
        },
        remember(group,isMember=false) {
            if(!owner||typeof group?.id!=='string')return;
            entries.delete(group.id);
            if((group.visibility!=='public'&&!(group.visibility==='private'&&isMember===true))||typeof group.name!=='string')return;
            entries.set(group.id,{slug:group.link_slug,overview:{name:group.name,description:typeof group.description==='string'?group.description:''},until:now()+ttl});
            while(entries.size>limit)entries.delete(entries.keys().next().value);
        }
    };
}
