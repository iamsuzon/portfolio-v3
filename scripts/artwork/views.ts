// Vector studies are static illustrations. All example figures are local to each concept.
import { findWork } from '../../src/data/portfolio.ts';
import type { WorkSlug } from '../../src/data/slugs.ts';

// Background, paper, ink and accent.
type Palette = [string, string, string, string];

const palettes: Partial<Record<WorkSlug, Palette>> = {
  forma: ['#efe3d5', '#fffaf3', '#201a16', '#be490d'],
  ledger: ['#e5dcff', '#ffffff', '#1c1232', '#6b2ff0'],
  roam: ['#c4d7de', '#f5faf9', '#122e36', '#286479'],
  tempo: ['#b8cffe', '#f6f7ff', '#1d1951', '#483df1'],
  morrow: ['#dae5b0', '#f9fae9', '#273611', '#53682a'],
  orbit: ['#312e30', '#16161a', '#fcfaff', '#ff793f'],
  'still-studio': ['#d7d6d2', '#f9f8f5', '#141414', '#474742'],
  petal: ['#ffbdc9', '#fff0ee', '#671227', '#b40932'],
  stride: ['#e3f779', '#151816', '#fafdf9', '#dfff31'],
};

function view(slug: WorkSlug, name: string, colors: Palette, second: boolean): string {
  const [bg, paper, ink, accent] = colors;
  const type = ['morrow','petal'].includes(slug) ? 'Georgia,serif' : 'Arial,sans-serif';
  const txt = (x: number, y: number, value: string, size=22, weight=500, fill=ink, anchor='start') =>
    `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}" fill="${fill}">${value}</text>`;
  const box = (x: number, y: number, w: number, h: number, r: number, fill: string) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
  const dot = (x: number, y: number, r: number, fill: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const line = (d: string, w=3, color=ink) => `<path d="${d}" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  const soft = (d: string) => `<g opacity=".14">${d}</g>`;
  const rows = (values: [string, string][]) => values.map(([label,value],i) =>
    soft(line('M88 '+(215+i*78)+'h544',2)) + txt(88,264+i*78,label,23,600) +
    txt(632,264+i*78,value,23,600,accent,'end')).join('');
  const title = (value: string) => txt(88,177,value,39,700);
  const series = (n: number, fn: (index: number) => string) => Array.from({length:n},(_,i)=>fn(i)).join('');
  let content: string;
  switch (slug) {
    case 'forma':
      content = second ? title('Your bag')+rows([['Lounge chair','Terracotta'],['Quantity','1'],['Subtotal','$1,490']]) :
        title('Choose a finish') + ['#cb5314','#dfc6a4','#737b4c','#292725'].map((color,i) => {
          const x=148+i*141;
          return dot(x,296,55,color)+soft(series(7,j=>line(`M${x-32} ${272+j*8}h64`,2,paper)))+
            txt(x,392,['Terracotta','Sand','Olive','Charcoal'][i]!,20,600,ink,'middle');
        }).join('') + line('M148 233a63 63 0 1 1-.1 0',3);
      break;
    case 'ledger':
      content = second ? title('Recent activity')+rows([['Blue Bottle Coffee','−$6.50'],['Salary','+$3,200'],['May 31 balance','$24,860']]) :
        title('$24,860') + txt(632,174,'May',24,600,accent,'end') +
        soft(series(4,i=>line('M88 '+(219+i*50)+'h544',2)))+
        line('M89 350 Q138 320 156 325 T236 297 T316 301 T414 256 T529 247 T627 214',7,accent)+
        dot(627,214,10,accent)+txt(88,410,'May 1')+txt(632,410,'May 31',22,500,ink,'end');
      break;
    case 'roam':
      content = second ? title('Trail itinerary')+rows([['Day 01','Valley to base camp'],['Day 02','Ridge crossing'],['Day 03','Descent to the lake']]) :
        title('Alpine traverse')+txt(88,222,'3 days     /     24 km     /     1,650 m gain',23)+
        '<path d="M88 380 189 289 254 329 381 246 490 334 551 294 632 382V420H88Z" fill="#a9c7d0"/>'+
        '<path d="M88 377 238 344 322 382 467 304 632 390V420H88Z" fill="#406673"/>'+
        line('M88 377 238 344 322 382 467 304 632 390',4,ink);
      break;
    case 'tempo':
      content = title(second?'Meeting':'Recording')+txt(632,177,second?'02:46 / 12:34':'12:34',24,700,accent,'end')+
        series(68,i=>{const h=12+Math.abs(Math.sin(i*.44)*Math.cos(i*.09))*94;
          return box(89+i*8,270-h/2,5,h,3,second&&i>15?'#b9b4f4':accent)})+
        dot(360,384,40,accent)+(second?
          '<path d="M350 366v36l30-18Z" fill="white"/>'+txt(206,392,'−15 s',24,600)+txt(459,392,'+15 s',24,600)+line('M214 211v114',3):
          box(346,370,28,28,5,paper));
      break;
    case 'morrow':
      content = second ? title('A bowl of matcha')+rows([['01    Sift','2 g matcha'],['02    Pour','70 ml warm water'],['03    Whisk','Until frothy']]) :
        title('Find your blend') + ['Ceremonial','Latte blend'].map((label,i)=>{
          const x=213+i*292;
          return box(x-76,225,152,116,12,i?'#85914c':accent)+line(`M${x-74} 250h148`,2,ink)+
          txt(x,303,'Morrow',28,600,paper,'middle')+txt(x,385,label,26,700,ink,'middle')+txt(x,418,i?'With milk':'With water',21,500,ink,'middle');
        }).join('');
      break;
    case 'orbit':
      content = second ? title('Server response') + rows([['Web 01   ·   Healthy','93 ms'],['Web 02   ·   Slow','246 ms'],['Web 03   ·   Healthy','87 ms']]) :
        title('142 ms') + txt(632,175,'Last 24 hours',22,500,ink,'end')+
        [56,64,57,52,46,52,74,87,96,74,81,93,112,97,124,139,188,130,84,77,93,77,84,96].map((h,i)=>
          box(88+i*23,380-h,15,h,5,h>130?'#ff4e32':accent)).join('')+
        txt(88,420,'00:00')+txt(632,420,'23:59',22,500,ink,'end');
      break;
    case 'still-studio':
      content = title(second?'Courtyard plan':'South elevation')+(second?
        line('M166 217H554V418H166Z M166 281H554 M166 353H554 M293 217V418 M427 217V418',4)+
        box(300,288,120,58,0,'#c8ccbb')+dot(361,316,20,'#868f78')+line('M200 240h60v19h-60z M477 384h38',3):
        box(137,233,437,157,0,'#d7d6d2')+box(320,275,254,115,0,'#373735')+line('M85 392H634 M137 233H574V390 M137 233V390',4)+
        series(6,i=>line(`M${332+i*46} 275v114`,2,paper))+box(173,310,48,80,0,ink));
      break;
    case 'petal':
      content = second ? title('Delivery') + rows([['Date','Friday, May 8'],['Time','9 am – 12 pm'],['Repeat','Just once']]) :
        title('Seasonal tulips') + [12,18,24].map((n,i)=>{
          const x=170+i*190;
          return series(3+i*2,j=>{
            const offset=j-(1+i),y=238+Math.abs(offset)*9;
            return line(`M${x} 326L${x+offset*19} ${y}`,4,'#346347')+
              `<path transform="translate(${x+offset*19} ${y}) rotate(${offset*10})" d="M-13-16Q0-4 13-16Q17 17 0 17Q-17 17-13-16" fill="${j%2?accent:'#f54859'}"/>`;
          })+txt(x,371,n+' stems',24,700,ink,'middle')+txt(x,409,['$32','$44','$56'][i]!,23,500,ink,'middle');
        }).join('');
      break;
    case 'stride':
      content = second ? title('Kilometer splits')+['5:08','5:02','4:49','4:56'].map((t,i)=>
        txt(88,248+i*54,'0'+(i+1),22,600)+box(150,228+i*54,[310,337,381,355][i]!,23,6,accent)+txt(632,248+i*54,t,23,700,ink,'end')).join('') :
        title('8.42 km')+txt(632,175,'42:16',26,700,accent,'end')+
        soft(series(12,i=>line(`M${95+i*42} 214l48 196`,2))+series(5,i=>line(`M89 ${240+i*42}l537 -32`,2)))+
        line('M253 370 175 315 260 285 322 239 430 235 501 280 540 338 423 365 383 335 253 370',7,accent)+dot(253,370,12,ink);
      break;
    default: throw new Error(`No study for ${slug}`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="510" viewBox="0 0 720 510" font-family="${type}">
${box(0,0,720,510,0,bg)}${box(42,40,636,430,24,paper)}
${txt(88,105,name,29,700)}${series(3,i=>dot(600+i*14,95,4,accent))}
${content}
</svg>`;
}

export function renderStudies(slug: string): [string, string] {
  const item = findWork(slug);
  const colors = item && palettes[item.slug];
  if (!item || !colors) throw new Error(`No study for ${slug}`);
  return [view(item.slug, item.name, colors, false), view(item.slug, item.name, colors, true)];
}
