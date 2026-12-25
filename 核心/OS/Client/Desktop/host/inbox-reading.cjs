'use strict';
const {inspectJson,atomicWriteJson} = require('./json-storage.cjs');

function validRows(rows) {
  return Array.isArray(rows) && rows.length <= 3 && rows.every(row =>
    typeof row?.key === 'string' && /^(?:group:)?[a-zA-Z0-9_-]{1,128}$/.test(row.key) &&
    Number.isFinite(row.y) && Math.abs(row.y) <= 16384);
}
function homeInboxReading(file, params) {
  if (Object.hasOwn(params, 'rows')) {
    if (!validRows(params.rows)) throw Error('会话列表的阅读位置无效');
    atomicWriteJson(file, {version:1, rows:params.rows.map(({key,y}) => ({key,y}))});
    return {ok:true};
  }
  const data = inspectJson(file, {maxBytes:4096});
  if (data.status === 'missing') return {ok:true, rows:[]};
  if (data.status !== 'valid' || data.value?.version !== 1 || !validRows(data.value.rows)) throw Error('会话列表的阅读位置暂不可读');
  return {ok:true, rows:data.value.rows};
}
module.exports = {homeInboxReading};
