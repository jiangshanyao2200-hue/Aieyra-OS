// AI-CHAIN: hub.map -> lib.domain | Flat 16-unit symbols shared by each definition and its named imports. | center | center.city
import {branchSymbol} from './branch-symbols.mjs';
const symbols={
 controls:'M-6 -2H6M-6 3H6M-2 -4V0M3 1V5',
 containers:'M-6 -5H6V5H-6ZM-1 -5V5',
 identity:'M0 -5A2 2 0 1 1 0 -1A2 2 0 1 1 0 -5M-5 5Q0 -3 5 5',
 feedback:'M-6 -4H6V3H0L-3 5V3H-6ZM-3 -1H3',
 tokens:'M0 -6L6 0L0 6L-6 0ZM-2 0H2',
 motion:'M-6 2H-3L0 -4L3 4L6 -2',
 file:'M-4 -6H1L5 -2V6H-4ZM1 -6V-2H5M-1 2H2',
 css:'M-6 -5H6L4 5H-4ZM-2 -1H2',
 go:'M-6 -1H-2M-5 2H-3M0 3L4 0L0 -3',
 html:'M-3 -3L-6 0L-3 3M3 -3L6 0L3 3M1 -5L-1 5',
};
// Use only the trusted local branch library. No path data is read from
// the project being inspected. Unknown controls use a category silhouette.
const paths=new Map();
export function packageForm(c){
 const path=branchSymbol({kind:'lib-comp',component:{id:c.key}})?.[1];
 if(!path)return c.category;
 paths.set(c.key,path);return c.key;
}
export function componentSymbol(p){
 return paths.get(p.form)||symbols[p.form]||symbols[p.ext]||symbols.file;
}
export function componentForm(item,index){
 const matches=index.bySource.get(item.entry?.file||item.path)||[];
 const exact=matches.find(c=>c.exports.includes(item.target));
 // A multi-purpose file has no single UI form if its families disagree.
 if(exact||matches.length===1)return packageForm(exact||matches[0]);
 return matches.length&&matches.every(c=>c.category===matches[0].category)?matches[0].category:'';
}
