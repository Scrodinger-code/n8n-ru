// Runs in the editor only, before n8n indexes its node descriptions.
// Keep the original API objects untouched, including defaults, expressions and option values.
export function translateBaseNodes(types, strings, overrides) {
  function translate(record, kind, local) {
    const copy = { ...record };
    const fields = kind === 'node' ? ['description'] :
      kind === 'message' ? ['message'] : ['displayName', 'description', 'hint', 'placeholder'];
    if (kind === 'options' && 'value' in record && (!('displayName' in record) || record.displayName === record.name)) {
      fields.push('name', 'action');
    }
    for (const key of fields) {
      const text = record[key];
      if (typeof text !== 'string' || !text.trim() || text.startsWith('=')) continue;
      // Preserve literal examples such as MIME types, time zones, paths and field names.
      if (key === 'placeholder' && (/^[a-z][\w.-]*$/.test(text) ||
          /^(?:#|@|\$|\{|\[|\/|https?:|[\w.-]+[,:=/])/i.test(text))) continue;
      if (local && Object.hasOwn(local, text)) copy[key] = local[text];
      else if (Object.hasOwn(strings, text)) copy[key] = strings[text];
    }
    for (const key of ['properties', 'options', 'values', 'modes', 'hints']) {
      if (!Array.isArray(record[key])) continue;
      copy[key] = record[key].map(item => item && typeof item === 'object'
        ? translate(item, key === 'hints' ? 'message' : key, local) : item);
    }
    if (record.typeOptions?.slowLoadNotice?.message) {
      copy.typeOptions = { ...record.typeOptions,
        slowLoadNotice: translate(record.typeOptions.slowLoadNotice, 'message', local) };
    }
    return copy;
  }
  return types.map(node => {
    if (!node?.name?.startsWith('n8n-nodes-base.') || node.hidden) return node;
    return translate(node, 'node', overrides[node.name.slice('n8n-nodes-base.'.length)]);
  });
}
