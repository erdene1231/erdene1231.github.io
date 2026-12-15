export function columnPreference(value){const n=Number(value);return[1,2,3].includes(n)?n:1;}
export function effectiveColumns(preference,width){return Math.min(columnPreference(preference),3,Math.max(1,Math.floor((Math.max(0,Number(width)||0)+16)/316)));}

export function autoColumns(width){return effectiveColumns(3,width);}
