import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';

const TAG_RE = /^[a-z0-9][a-z0-9.+#-]{0,23}$/;

export default function TagInput({ value, onChange, id, max = 5 }) {
  const [text, setText] = useState('');
  const [hl, setHl] = useState(0);
  const { data } = useQuery({ queryKey: ['tags', 'popular'], queryFn: () => api('/tags') });
  const all = data?.tags || [];
  const q = text.trim().toLowerCase();
  const suggestions = q
    ? all.filter((t) => t.name.includes(q) && !value.includes(t.name)).slice(0, 6)
    : [];

  function add(name) {
    const tag = name.trim().toLowerCase();
    if (!tag || value.includes(tag) || value.length >= max || !TAG_RE.test(tag)) return;
    onChange([...value, tag]);
    setText('');
    setHl(0);
  }

  function onKeyDown(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setHl((h) => Math.min(h + 1, suggestions.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHl((h) => Math.max(h - 1, 0)); }
    else if (e.key === 'Enter' || e.key === ',' || e.key === 'Tab') {
      if (!q) return;
      e.preventDefault();
      add(suggestions[hl]?.name || q);
    } else if (e.key === 'Backspace' && !text && value.length) {
      onChange(value.slice(0, -1));
    }
  }

  const invalidTyped = q && !TAG_RE.test(q);
  return (
    <div>
      <div className="taginput">
        {value.map((t) => (
          <span className="tag" key={t}>{t}<button type="button" aria-label={`Remove ${t}`} onClick={() => onChange(value.filter((x) => x !== t))}>×</button></span>
        ))}
        {value.length < max && (
          <input
            id={id} value={text} onKeyDown={onKeyDown} autoComplete="off"
            onChange={(e) => { setText(e.target.value.replace(/\s/g, '')); setHl(0); }}
            placeholder={value.length ? 'Add another tag' : 'e.g. react, node.js, postgresql'}
          />
        )}
        {suggestions.length > 0 && (
          <div className="suggest" role="listbox">
            {suggestions.map((t, i) => (
              <button type="button" key={t.name} className={i === hl ? 'hl' : ''} onMouseDown={(e) => { e.preventDefault(); add(t.name); }}>
                <span className="tag">{t.name}</span> <span className="muted small">×{t.questionCount}</span>
                {t.description && <small>{t.description}</small>}
              </button>
            ))}
          </div>
        )}
      </div>
      {invalidTyped && <p className="error-text">Tags use lowercase letters, numbers and . + # - only.</p>}
    </div>
  );
}
