'use strict';

const catalog = require('./model-catalog.cjs');

const fields = {
 image: [
  {key:'size', label:'图片尺寸', type:'enum', values:['auto','1024x1024','1536x1024','1024x1536']},
  {key:'quality', label:'画质', type:'enum', values:['low','medium','high','xhigh','max']},
 ],
 video: [
  {key:'size', label:'视频画幅', type:'enum', values:['1280x720','720x1280','1024x1024']},
  {key:'duration', label:'时长（秒）', type:'integer', min:1, max:30},
 ],
};

function saved(profile, kind) {
 if (!Object.hasOwn(fields, kind)) throw Error('不支持的媒体参数类型');
 const settings = profile.media_parameters && Object.hasOwn(profile.media_parameters, kind) ? profile.media_parameters[kind] : null;
 if (settings) return settings;
 // Existing installations may already have a same-kind model snapshot.
 if (profile.parameter_template && profile.template_parameters?.model &&
     (catalog.museKind(profile) || profile.kind) === kind) {
  const model = profile.template_parameters.model;
  return {template:{id:profile.parameter_template, model, protocol_model:model}};
 }
 return {};
}

function projection(profile, kind) {
 if (!Object.hasOwn(fields, kind)) throw Error('不支持的媒体参数类型');
 const settings = saved(profile, kind);
 const values = {...settings.template?.values, ...settings.values};
 const ownProtocol = catalog.museKind(profile);
 const templateProtocol = catalog.museKind({...profile, model:settings.template?.protocol_model});
 const museImage = kind === 'image' && (ownProtocol || templateProtocol) === 'image';
 const parameters = fields[kind].filter(f => !(museImage && f.key === 'quality'))
  .map(f => ({...f, value:values[f.key] ?? ''}));
 return {parameters, parameter_template:settings.template?.id || ''};
}

function store(profile, kind, settings) {
 profile.media_parameters = {...profile.media_parameters, [kind]:settings};
 if (profile.parameter_template && (catalog.museKind(profile) || profile.kind) === kind) {
  if (profile.reference_base_specs) profile.parameter_specs = profile.reference_base_specs;
  delete profile.parameter_template;
  delete profile.template_parameters;
  delete profile.reference_base_specs;
 }
}

function select(profile, kind, source) {
 const settings = {...saved(profile, kind)};
 if (source) {
  const prior = saved(source, kind);
  if (source === profile || prior.template) throw Error('请选择同类的独立模型参数');
  settings.template = {id:source.id, model:source.model, values:{...prior.values}};
  if (catalog.museKind(source) === kind) settings.template.protocol_model = source.model;
 } else {
  delete settings.template;
 }
 store(profile, kind, settings);
}

function edit(profile, kind, key, raw) {
 const field = projection(profile, kind).parameters.find(f => f.key === key);
 if (!field) throw Error('此媒体模型没有这个参数');
 const settings = saved(profile, kind);
 const values = {...settings.values};
 if (raw === '' || raw === null) {
  delete values[key];
 } else {
  const value = field.type === 'integer' && typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : raw;
  const valid = field.type === 'enum' ? field.values.includes(value) :
   Number.isInteger(value) && value >= field.min && value <= field.max;
  if (!valid) throw Error(field.label + '取值无效');
  values[key] = value;
 }
 store(profile, kind, {...settings, values});
}

module.exports = {projection, select, edit};
