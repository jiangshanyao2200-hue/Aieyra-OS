// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/src/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: bailian; supportsImages
// Impact: python -B scripts/code-atlas.py show Client/Desktop/src/image-capabilities.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const bailian=require('./bailian.cjs');

const {normalizeBaseUrl}=require('../ui/model-endpoint.mjs');
const rules=require('../../../API/adapter/model-routes.json');

// 同一份已验收路由由 Go 编译进程序。未匹配或有歧义时只保留基础协议。
function matchingRules(p){
 if(!p || p.adapter_package || p.endpoint_path || !p.model||rules.schema!==2)return [];
 const base=normalizeBaseUrl(p.base_url);
 return rules.routes.filter(r=>r.adapter===(p.adapter||'deepseek')&&(r.model===p.model||r.models?.includes(p.model))&&
   (r.endpoint_group?r.endpoint_group==='bailian'&&bailian.matches(base):r.origins?.includes(base)));
}
function features(p) {
 if(p?.enabled===false||p?.kind&&p.kind!=='chat')return {};
 const matching=matchingRules(p).filter(r=>r.wire===(p.api_protocol||'responses'));
 return matching.length===1?matching[0].features:{};
}
function verifiedProtocols(p){return [...new Set(matchingRules(p).map(r=>r.wire))];}
function supportsImages(p){return features(p).vision===true;}
module.exports={supportsImages,features,verifiedProtocols};
