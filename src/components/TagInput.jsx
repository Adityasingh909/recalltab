import { Plus, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';

export function TagInput({
  tags = [],
  onChange,
  availableTags = [],
  placeholder = 'Add tag and press Enter...',
  compact = false,
}) {
  const [input, setInput] = useState('');
  const [focused, setFocused] = useState(false);

  const normalizedExisting = useMemo(
    () => new Set(tags.map((t) => t.toLowerCase())),
    [tags]
  );

  const suggestions = useMemo(() => {
    const query = input.trim().toLowerCase();
    return availableTags
      .filter((tag) => !normalizedExisting.has(tag.toLowerCase()))
      .filter((tag) => !query || tag.toLowerCase().includes(query))
      .slice(0, 6);
  }, [availableTags, input, normalizedExisting]);

  const commitTag = (rawValue) => {
    const cleaned = String(rawValue ?? '').trim().replace(/^#/, '').replace(/,+$/, '').trim();
    if (!cleaned) return;
    if (!normalizedExisting.has(cleaned.toLowerCase())) {
      onChange([...tags, cleaned]);
    }
    setInput('');
  };

  const removeTag = (target) => {
    onChange(tags.filter((t) => t !== target));
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      if (input.trim()) {
        e.preventDefault();
        commitTag(input);
      }
    } else if (e.key === 'Backspace' && !input && tags.length > 0) {
      removeTag(tags[tags.length - 1]);
    }
  };

  return (
    <div className="relative">
      <div
        className={`rt-input flex flex-wrap items-center gap-1.5 ${
          compact ? 'px-2.5 py-1.5 min-h-[36px]' : 'px-3 py-2 min-h-[40px]'
        }`}
      >
        {tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium"
            style={{
              backgroundColor: 'var(--primary-soft)',
              color: 'var(--primary)',
            }}
          >
            <span>#{tag}</span>
            <button
              type="button"
              onClick={() => removeTag(tag)}
              className="hover:opacity-75 focus:outline-none"
              aria-label={`Remove tag ${tag}`}
            >
              <X size={11} />
            </button>
          </span>
        ))}
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setTimeout(() => setFocused(false), 140);
          }}
          placeholder={tags.length === 0 ? placeholder : 'Add another...'}
          className="flex-1 min-w-[110px] bg-transparent text-xs outline-none border-none"
          style={{ color: 'var(--text-main)' }}
        />
        {input.trim() && (
          <button
            type="button"
            onClick={() => commitTag(input)}
            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[11px] font-medium"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <Plus size={11} />
            Add
          </button>
        )}
      </div>

      {focused && suggestions.length > 0 && (
        <div
          className="rt-surface absolute left-0 right-0 mt-1 p-1.5 rounded-lg z-30 flex flex-wrap gap-1"
          style={{ boxShadow: 'var(--shadow-md)' }}
        >
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                commitTag(suggestion);
              }}
              className="px-2 py-1 rounded-md text-xs transition-colors hover:opacity-85"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              #{suggestion}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
