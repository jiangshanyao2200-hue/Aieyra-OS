'use strict';

const programs=require('../assets/programs/identity.json');
const groups=new Map();
for(const [id,program] of Object.entries(programs)){
 if(!program.section)continue;
 const owner=program.owner||id;
 if(!groups.has(owner))groups.set(owner,{id:owner,pages:{}});
 groups.get(owner).pages[id]=program.section;
}
function domain(page){return groups.get(programs[page]?.owner||page);}
function topLevel(apps){
 const present=new Set(apps.map(row=>row.module));
 return apps.filter(row=>{const owner=programs[row.module]?.owner;return owner!=='home'&&(!owner||!present.has(owner));});
}
module.exports={domain,topLevel};
