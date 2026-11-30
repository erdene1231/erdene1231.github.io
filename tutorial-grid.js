// Optional presentation over the original cell strings. Merging never rewrites rows.
export const gridKey = (row, col) => row + ':' + col;
export const safeGridColor = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
export const isCellGrid = b => b?.type === 'table' || (b?.type === 'diagram' && ['array', 'dp'].includes(b.kind));

export function gridDimensions(b) {
    if (!isCellGrid(b) || !Array.isArray(b.rows) || !b.rows.length) throw Error('Нүдтэй хүснэгт сонгоно уу.');
    const rows = b.rows.length, cols = b.rows[0]?.length;
    const maxRows = b.type === 'table' ? 100 : 20, maxCols = b.type === 'table' ? 8 : 30;
    if (!Number.isInteger(cols) || cols < 1 || cols > maxCols || rows > maxRows ||
        b.rows.some(row => !Array.isArray(row) || row.length !== cols || row.some(s => typeof s !== 'string'))) {
        throw Error('Мөр бүр ижил тооны нүдтэй, зөв хэмжээтэй байна.');
    }
    return {rows, cols};
}

export const validGridFontSize = value => Number.isFinite(value) && value >= 8 && value <= 96;

export function validateGridPresentation(b) {
    if (!isCellGrid(b) || b.gridPresentation === undefined) return true;
    const {rows, cols} = gridDimensions(b), g = b.gridPresentation;
    const object = value => value && typeof value === 'object' && !Array.isArray(value);
    const keys = (value, allowed) => Object.keys(value).every(k => allowed.includes(k));
    if (!object(g) || !keys(g, ['colors', 'merges', 'fontSizes'])) throw Error('Нүдний өнгө/нэгтгэлийн бүтэц буруу.');
    const colors = g.colors ?? [], merges = g.merges ?? [], sizes = g.fontSizes ?? [];
    const headerOffset = b.type === 'table' ? 1 : 0;
    if ((g.fontSizes !== undefined && !Array.isArray(g.fontSizes)) || sizes.length > (rows + headerOffset) * cols) throw Error('Нүдний үсгийн хэмжээний жагсаалт буруу.');
    const sized = new Set();
    for (const entry of sizes) {
        if (!object(entry) || !keys(entry,['row','col','size']) || !Number.isInteger(entry.row) || !Number.isInteger(entry.col) ||
            entry.row < -headerOffset || entry.row >= rows || entry.col < 0 || entry.col >= cols || !validGridFontSize(entry.size) ||
            sized.has(gridKey(entry.row,entry.col))) throw Error('Нүдний үсгийн хэмжээ эсвэл байрлал буруу/давхардсан.');
        sized.add(gridKey(entry.row,entry.col));
    }
    if ((g.colors !== undefined && !Array.isArray(g.colors)) || (g.merges !== undefined && !Array.isArray(g.merges)) ||
        colors.length > rows * cols || merges.length > Math.floor(rows * cols / 2)) throw Error('Нүдний тохиргооны тоо буруу.');
    const validCell = v => object(v) && Number.isInteger(v.row) && Number.isInteger(v.col) &&
        v.row >= 0 && v.row < rows && v.col >= 0 && v.col < cols;
    const painted = new Set(), occupied = new Set();
    for (const c of colors) {
        const key = gridKey(c?.row, c?.col);
        if (!validCell(c) || !keys(c, ['row', 'col', 'color']) || !safeGridColor(c.color) || painted.has(key)) {
            throw Error('Нүдний өнгө эсвэл байрлал буруу/давхардсан.');
        }
        painted.add(key);
    }
    for (const m of merges) {
        if (!validCell(m) || !keys(m, ['row', 'col', 'rowSpan', 'colSpan']) ||
            !Number.isInteger(m.rowSpan) || !Number.isInteger(m.colSpan) || m.rowSpan < 1 || m.colSpan < 1 ||
            m.rowSpan * m.colSpan < 2 || m.row + m.rowSpan > rows || m.col + m.colSpan > cols) {
            throw Error('Нэгтгэх бүс тэгш өнцөгт бөгөөд хүснэгтийн дотор байна.');
        }
        for (let r = m.row; r < m.row + m.rowSpan; r++) for (let c = m.col; c < m.col + m.colSpan; c++) {
            const key = gridKey(r, c);
            if (occupied.has(key)) throw Error('Нэгтгэсэн бүсүүд давхцаж болохгүй.');
            occupied.add(key);
        }
    }
    return true;
}

export function gridLayout(b) {
    validateGridPresentation(b);
    const colors = new Map((b.gridPresentation?.colors || []).map(c => [gridKey(c.row, c.col), c.color]));
    const regions = new Map();
    for (const m of b.gridPresentation?.merges || []) {
        for (let r = m.row; r < m.row + m.rowSpan; r++) for (let c = m.col; c < m.col + m.colSpan; c++) regions.set(gridKey(r, c), m);
    }
    const fontSizes = new Map((b.gridPresentation?.fontSizes || []).map(v => [gridKey(v.row,v.col), v.size]));
    return {colors, regions, fontSizes};
}

export function regionCells(m) {
    const cells = [];
    for (let row = m.row; row < m.row + m.rowSpan; row++) for (let col = m.col; col < m.col + m.colSpan; col++) cells.push([row, col]);
    return cells;
}

function selectedCells(b, selection, headers=false) {
    const {rows, cols} = gridDimensions(b), cells = new Map();
    for (const pair of selection) {
        if (!Array.isArray(pair) || pair.length !== 2 || !pair.every(Number.isInteger) || pair[0] < (headers && b.type === 'table' ? -1 : 0) || pair[0] >= rows || pair[1] < 0 || pair[1] >= cols) throw Error('Сонгосон нүд хүснэгтийн гадна байна.');
        cells.set(gridKey(...pair), pair);
    }
    if (!cells.size) throw Error('Эхлээд нүд сонгоно уу.');
    return [...cells.values()];
}

export function mergedSelection(b, selection) {
    const {regions} = gridLayout(b), cells = new Map();
    for (const [r, c] of selectedCells(b, selection)) {
        for (const pair of regionCells(regions.get(gridKey(r, c)) || {row:r, col:c, rowSpan:1, colSpan:1})) cells.set(gridKey(...pair), pair);
    }
    return [...cells.values()];
}

export function mergeGridCells(b, selection) {
    validateGridPresentation(b);
    const cells = selectedCells(b, selection);
    if (cells.length < 2) throw Error('Нэгтгэхийн тулд дор хаяж хоёр нүд сонгоно уу.');
    const rs = cells.map(c => c[0]), cs = cells.map(c => c[1]);
    const row = Math.min(...rs), col = Math.min(...cs), rowSpan = Math.max(...rs) - row + 1, colSpan = Math.max(...cs) - col + 1;
    if (rowSpan * colSpan !== cells.length) throw Error('Нэгтгэх сонголт завсаргүй тэгш өнцөгт байна.');
    const {regions} = gridLayout(b);
    if (cells.some(c => regions.has(gridKey(...c)))) throw Error('Өмнөх нэгтгэлтэй давхцаж байна. Эхлээд салгана уу.');
    const next = structuredClone(b.gridPresentation || {});
    (next.merges ??= []).push({row, col, rowSpan, colSpan});
    validateGridPresentation({...b, gridPresentation:next});
    return next;
}

export function unmergeGridCells(b, selection) {
    validateGridPresentation(b);
    const cells = new Set(selectedCells(b, selection).map(c => gridKey(...c)));
    const next = structuredClone(b.gridPresentation || {});
    next.merges = (next.merges || []).filter(m => !regionCells(m).some(c => cells.has(gridKey(...c))));
    return next;
}

export function colorGridCells(b, selection, color) {
    if (color !== undefined && !safeGridColor(color)) throw Error('Өнгө #RRGGBB хэлбэртэй байна.');
    const cells = mergedSelection(b, selection), next = structuredClone(b.gridPresentation || {});
    const colors = new Map((next.colors || []).map(c => [gridKey(c.row, c.col), c]));
    for (const [row, col] of cells) {
        if (color === undefined) colors.delete(gridKey(row, col));
        else colors.set(gridKey(row, col), {row, col, color});
    }
    next.colors = [...colors.values()].sort((a,b) => a.row-b.row || a.col-b.col);
    validateGridPresentation({...b, gridPresentation:next});
    return next;
}

// Coordinates address original strings, including individually inside a merged region.
export function sizeGridText(b, selection, size) {
    validateGridPresentation(b);
    if (size !== undefined && !validGridFontSize(size)) throw Error('Үсгийн хэмжээ 8–96 px байна.');
    const next = structuredClone(b.gridPresentation || {});
    const sizes = new Map((next.fontSizes || []).map(v => [gridKey(v.row,v.col), v]));
    for (const [row,col] of selectedCells(b, selection, true)) {
        if (size === undefined) sizes.delete(gridKey(row,col));
        else sizes.set(gridKey(row,col),{row,col,size});
    }
    if (sizes.size) next.fontSizes = [...sizes.values()].sort((a,b) => a.row-b.row || a.col-b.col);
    else delete next.fontSizes;
    return Object.keys(next).length ? next : undefined;
}

export function gridTextColor(color) {
    if (!safeGridColor(color)) return '';
    const rgb = [1,3,5].map(i => parseInt(color.slice(i,i+2),16)/255).map(v => v <= 0.04045 ? v/12.92 : ((v+0.055)/1.055)**2.4);
    const lum = rgb[0]*0.2126 + rgb[1]*0.7152 + rgb[2]*0.0722;
    return (lum+0.05)/0.05 >= 1.05/(lum+0.05) ? '#000000' : '#ffffff';
}

export function gridCellText(b, m) {
    const values = regionCells(m).map(([r,c]) => b.rows[r][c]);
    return new Set(values).size === 1 ? values[0] : values.join(' · ');
}

// A single inline formatting context keeps the text and math on the same baseline.
function cellContent(cell, b, region, fontSizes, options) {
    const {editor=false,onCell}=options;
    const content=document.createElement(editor?'button':'span');
    content.className=editor?'grid-select-cell':'grid-cell-content';
    const line=document.createElement('span');
    line.className='grid-text-line';
    line.dataset.siteNoTranslate='';
    const parts=regionCells(region).map(([r,c])=>({text:r===-1?b.headers[c]:b.rows[r][c],size:fontSizes.get(gridKey(r,c))}));
    const first=parts[0];
    // Duplicate merged labels collapse only if they also look identical.
    const visible=parts.every(p=>p.text===first.text && p.size===first.size)?[first]:parts;
    for(const [i,part] of visible.entries()){
        if(i)line.append(document.createTextNode(' · '));
        const span=document.createElement('span');span.textContent=part.text;
        if(part.size!==undefined)span.style.fontSize=part.size+'px';
        line.append(span);
    }
    content.append(line);
    if (editor) {
        content.type='button';content.setAttribute('aria-pressed','false');
        const address=region.row===-1?'Гарчиг':('Мөр '+(region.row+1));
        content.setAttribute('aria-label',address+', багана '+(region.col+1)+': '+content.textContent);
        content.onclick=e=>onCell?.(region,e);
    }
    cell.append(content);
    return content;
}
// Font-only edits must not change unrelated row heights, column widths or text alignment.
const hasGridGeometry = b => b.gridPresentation && (b.gridPresentation.fontSizes === undefined ||
    b.gridPresentation.colors !== undefined || b.gridPresentation.merges !== undefined);

export function renderGridHeaders(parent,b,options={}) {
    const {fontSizes}=gridLayout(b),tr=document.createElement('tr'),buttons=[];
    b.headers.forEach((_,col)=>{
        const th=document.createElement('th'),region={row:-1,col,rowSpan:1,colSpan:1};
        th.scope='col';th.dataset.gridRow=-1;th.dataset.gridCol=col;
        if(options.editor)buttons.push({button:cellContent(th,b,region,fontSizes,options),region});
        else {th.textContent=b.headers[col];const size=fontSizes.get(gridKey(-1,col));if(size!==undefined)th.style.fontSize=size+'px';}
        tr.append(th);
    });
    parent.append(tr);
    return buttons;
}

// Both native reader and editor preview use the same spans, colors and cell text.
export function renderGridRows(parent, b, {editor=false, onCell}={}) {
    const {colors, regions, fontSizes} = gridLayout(b), high = new Set(b.highlights || []), buttons = [];
    b.rows.forEach((row,r) => {
        const tr = document.createElement('tr');
        row.forEach((_,c) => {
            const m = regions.get(gridKey(r,c)) || {row:r,col:c,rowSpan:1,colSpan:1};
            if (m.row !== r || m.col !== c) return;
            const td = document.createElement('td');
            td.rowSpan=m.rowSpan; td.colSpan=m.colSpan; td.dataset.gridRow=r; td.dataset.gridCol=c;
            const cells=regionCells(m), color=colors.get(gridKey(r,c));
            if (color) {td.style.backgroundColor=color;td.style.color=gridTextColor(color);}
            if (cells.some(p=>high.has(gridKey(...p)))) td.classList.add('highlight');
            for (const [side,neighbors] of [['left',Array.from({length:m.rowSpan},(_,i)=>[r+i,c-1])],['right',Array.from({length:m.rowSpan},(_,i)=>[r+i,c+m.colSpan])],['top',Array.from({length:m.colSpan},(_,i)=>[r-1,c+i])],['bottom',Array.from({length:m.colSpan},(_,i)=>[r+m.rowSpan,c+i])]]) {
                if(neighbors.some(p=>high.has(gridKey(...p))))td.classList.add('highlight-border-'+side);
            }
            const content=cellContent(td,b,m,fontSizes,{editor,onCell});
            if(hasGridGeometry(b))content.style.minHeight=(48*m.rowSpan)+'px';
            if(editor)buttons.push({button:content,region:m});
            if(cells.length>1)td.title=cells.map(([y,x])=>(y+1)+':'+(x+1)+' '+b.rows[y][x]).join('; ');
            tr.append(td);
        });
        parent.append(tr);
    });
    return buttons;
}

export function prepareGridTable(table,b,{fixed=b.type==='diagram'}={}) {
    if(!hasGridGeometry(b))return;
    table.classList.add('grid-presented');
    if(fixed){
        const{cols}=gridDimensions(b),width=(cols*48)+'px';
        table.style.width=width;table.style.setProperty('--grid-width',width);table.style.tableLayout='fixed';
        // Merged first-row cells cannot establish the underlying unit columns.
        // Give every original column its own track before applying spans.
        table.querySelector(':scope > colgroup[data-grid-columns]')?.remove();
        const group=document.createElement('colgroup');group.dataset.gridColumns='true';
        for(let c=0;c<cols;c++){const col=document.createElement('col');col.style.width='48px';group.append(col);}
        table.prepend(group);
    }
}

export function validateGridDocument(b) {
    const {cols}=gridDimensions(b);
    const max=b.type==='table'?8000:500;
    if(b.rows.some(row=>row.some(s=>!s.trim()||s.length>max)))throw Error('Нүдний текст хоосон эсвэл хэт урт байна.');
    if(b.type==='table'&&(!Array.isArray(b.headers)||b.headers.length!==cols||b.headers.some(s=>typeof s!=='string'||!s.trim()||s.length>200)))throw Error('Хүснэгтийн гарчгууд буруу байна.');
    validateGridPresentation(b);
    return true;
}
