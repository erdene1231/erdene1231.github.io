// Responsive control placement is owned by the public reader. This helper
// only decorates the native search; its label and events stay on the input.
const search=document.querySelector('#tutorial-search');
const label=search?.closest('label');
if(label&&!label.querySelector('svg')){
 const ns='http://www.w3.org/2000/svg',icon=document.createElementNS(ns,'svg'),line=document.createElementNS(ns,'path');
 for(const [name,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','aria-hidden':'true',focusable:'false'}))icon.setAttribute(name,value);
 line.setAttribute('d','M21 21l-4.4-4.4M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z');icon.classList.add('tutorial-mobile-search-icon');icon.append(line);label.append(icon);
}
