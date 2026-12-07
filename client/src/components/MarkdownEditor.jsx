import { useRef, useState } from 'react';
import Markdown from './Markdown';

// Toolbar actions wrap the selection (or insert a placeholder).
const ACTIONS = [
  { label: 'B', title: 'Bold (Ctrl+B)', key: 'b', before: '**', after: '**', placeholder: 'bold text' },
  { label: 'I', title: 'Italic (Ctrl+I)', key: 'i', before: '_', after: '_', placeholder: 'italic text', style: { fontStyle: 'italic' } },
  { label: '</>', title: 'Inline code', before: '`', after: '`', placeholder: 'code' },
  { label: '{ }', title: 'Code block', before: '\n```js\n', after: '\n```\n', placeholder: '// your code here' },
  { label: 'Link', title: 'Link (Ctrl+K)', key: 'k', before: '[', after: '](https://)', placeholder: 'link text' },
  { label: '•', title: 'Bulleted list', before: '\n- ', after: '', placeholder: 'list item' },
  { label: '❝', title: 'Quote', before: '\n> ', after: '', placeholder: 'quote' },
];

export default function MarkdownEditor({ value, onChange, placeholder, id, minLength, invalid }) {
  const ref = useRef(null);
  const [tab, setTab] = useState('write');

  function apply(action) {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const selected = value.slice(s, e) || action.placeholder;
    const next = value.slice(0, s) + action.before + selected + action.after + value.slice(e);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const start = s + action.before.length;
      el.setSelectionRange(start, start + selected.length);
    });
  }

  function onKeyDown(e) {
    if (!(e.ctrlKey || e.metaKey)) return;
    const action = ACTIONS.find((a) => a.key === e.key.toLowerCase());
    if (action) { e.preventDefault(); apply(action); }
  }

  return (
    <div className="editor">
      <div className="editor-bar" role="toolbar" aria-label="Formatting">
        <button type="button" className={tab === 'write' ? 'on' : ''} onClick={() => setTab('write')}>Write</button>
        <button type="button" className={tab === 'preview' ? 'on' : ''} onClick={() => setTab('preview')}>Preview</button>
        <span className="sp" />
        {tab === 'write' && ACTIONS.map((a) => (
          <button type="button" key={a.title} title={a.title} aria-label={a.title} style={a.style} onClick={() => apply(a)}>{a.label}</button>
        ))}
      </div>
      {tab === 'write' ? (
        <textarea
          id={id} ref={ref} value={value} placeholder={placeholder} onKeyDown={onKeyDown}
          onChange={(e) => onChange(e.target.value)} aria-invalid={invalid || undefined}
        />
      ) : (
        <div className="preview">{value.trim() ? <Markdown>{value}</Markdown> : <p className="muted">Nothing to preview yet.</p>}</div>
      )}
      <div className="editor-foot">
        <span>Markdown supported: **bold**, `code`, ```code blocks```, tables</span>
        <span>{minLength && value.trim().length < minLength ? `${minLength - value.trim().length} more characters needed` : `${value.length} characters`}</span>
      </div>
    </div>
  );
}
