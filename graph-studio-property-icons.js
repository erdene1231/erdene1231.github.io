// Small Properties actions keep their translated names for keyboard and assistive use.
const icons={
 all:'M4 6h16M4 12h16M4 18h16M3 6l1 1 2-3m-3 8 1 1 2-3m-3 8 1 1 2-3',
 clear:'M6 6h12v12H6z',reset:'M4 12a8 8 0 1 1 2 5M4 6v6h6',
 lock:'M7 11V7a5 5 0 0 1 10 0v4M5 11h14v10H5z',
 unlock:'M7 11V7a5 5 0 0 1 9-3M5 11h14v10H5z',
 group:'M3 4h6m6 0h6v6m0 4v6h-6m-6 0H3v-6m0-4V4M8 9h8v6H8z',
 back:'M20 12H4m7-7-7 7 7 7',trash:'M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5',
 up:'M12 20V4m-6 6 6-6 6 6',down:'M12 4v16m-6-6 6 6 6-6',
 add:'M12 4v16M4 12h16',force:'M13 2 4 14h7l-1 8 10-12h-7z',
 swap:'M3 8h17m-4-4 4 4-4 4M21 16H4m4-4-4 4 4 4',
 unlink:'M9 15l6-6m-9 8-1 1a4 4 0 0 1-6-6l5-5m15-1 1-1a4 4 0 0 1 6 6l-5 5M3 3l18 18'
};
export function propertyIcon(button,name,label=button.textContent){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 for(const [k,v] of Object.entries({width:16,height:16,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,v);
 path.setAttribute('d',icons[name]);svg.append(path);button.replaceChildren(svg);
 button.classList.add('gs-property-icon');button.title=label;button.setAttribute('aria-label',label);
 return button;
}
