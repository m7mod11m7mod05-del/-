export function applyFilters(rows, filters = []) {
  return rows.filter((row) => filters.every((filter) => {
    const value = row[filter.column];
    if (filter.op === 'eq') return String(value ?? '') === String(filter.value ?? '');
    if (filter.op === 'neq') return String(value ?? '') !== String(filter.value ?? '');
    if (filter.op === 'in') return Array.isArray(filter.value) && filter.value.map(String).includes(String(value));
    if (filter.op === 'ilike') return String(value ?? '').toLowerCase().includes(String(filter.value ?? '').replace(/%/g, '').toLowerCase());
    if (filter.op === 'is') return filter.value === null ? value == null : value === filter.value;
    if (filter.op === 'not') return String(value ?? '') !== String(filter.value ?? '');
    if (filter.op === 'textSearch') return JSON.stringify(row).toLowerCase().includes(String(filter.value ?? '').toLowerCase());
    if (filter.op === 'or') return String(filter.value || '').split(',').some((part) => {
      const match = part.match(/^([a-zA-Z0-9_]+)\.([a-zA-Z]+)\.(.*)$/);
      if (!match) return false;
      const [, column, op, raw] = match;
      if (op === 'eq') return String(row[column] ?? '') === raw;
      if (op === 'ilike') return String(row[column] ?? '').toLowerCase().includes(raw.replace(/%/g, '').toLowerCase());
      return false;
    });
    return true;
  }));
}

export function applySelect(rows, columns) {
  if (!columns || columns === '*' || columns.includes('*') || columns.includes('(')) return rows;
  const wanted = columns.split(',').map((x) => x.trim()).filter(Boolean);
  return rows.map((row) => Object.fromEntries(wanted.map((key) => [key, row[key]])));
}
