// Shared by the native Matrix probe and its negative controls. Never log
// image URLs. Only the known in-memory fixture digests go into evidence.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

export function imageParts(items) {
  return items.flatMap(item => {
    const parts = item.type === 'function_call_output' ? item.output : item.content;
    if (!Array.isArray(parts)) return [];
    return parts.filter(p=>p.type==='input_image'||p.type==='image_url')
      .map(p=>p.type==='input_image' ? p.image_url : p.image_url.url);
  });
}

function imageDigest(url) {
  assert(typeof url==='string' && /^data:image\/[\w.+-]+;base64,/.test(url),'Expected inline fixture image');
  const encoded = url.slice(url.indexOf(',')+1);
  const data = Buffer.from(encoded,'base64');
  assert(data.length && data.toString('base64')===encoded,'Malformed image payload');
  return createHash('sha256').update(data).digest('hex');
}

// The fixture expects one original per successful call and none on failure.
// Verify per-ID ownership even when the total image count is correct.
export function verifyImageBatch(protocol,items,expected) {
  const chat = protocol==='chat_completions';
  assert(chat || protocol==='responses');
  const ids = expected.map(e=>e.id);
  assert(ids.length && new Set(ids).size===ids.length);
  const receipts = items.filter(m=>chat ? m.role==='tool' && ids.includes(m.tool_call_id)
    : m.type==='function_call_output' && ids.includes(m.call_id));
  assert.deepEqual(receipts.map(m=>chat?m.tool_call_id:m.call_id),ids,'Missing, duplicate or reordered receipt');
  const attached = new Map();
  if (chat) {
    // All tool responses precede a single user message. Each image in that
    // message belongs to its own source header, independent of result order.
    const first = items.indexOf(receipts[0]);
    for (const [n,receipt] of receipts.entries()) {
      assert(items[first+n]===receipt && typeof receipt.content==='string','Tool batch interrupted');
    }
    const observation = items[first+receipts.length];
    assert(observation?.role==='user' && Array.isArray(observation.content),'Missing tool image message');
    const parts = observation.content;
    for (let i=0; i<parts.length; i+=2) {
      const tag = parts[i], image = parts[i+1];
      const match = tag?.type==='text' && /^Image observations from .+ \(tool_call_id=([^\s()]+)\):$/.exec(tag.text);
      assert(match && image?.type==='image_url','Missing image source header or bytes');
      const id = match[1];
      assert(ids.includes(id) && !attached.has(id),'Unexpected or repeated image source');
      attached.set(id,imageDigest(image.image_url.url));
    }
  } else {
    for (const receipt of receipts) {
      const parts = Array.isArray(receipt.output) ? receipt.output : [];
      const images = parts.filter(p=>p.type==='input_image');
      assert(images.length<=1,'Repeated image in one tool result');
      if (images.length) attached.set(receipt.call_id,imageDigest(images[0].image_url));
    }
  }
  assert.equal(imageParts(items).length,attached.size,'Unexpected image outside the current batch');
  for (const {id,sha} of expected) {
    assert.equal(attached.get(id)??null,sha,'Wrong original for '+id);
  }
  return ids.map(id=>({id,sha:attached.get(id)??null}));
}
