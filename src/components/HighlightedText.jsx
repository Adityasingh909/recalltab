import React from 'react';
import { getSearchSegments } from '../utils/searchUtils.js';

export function HighlightedText({ text, query, className = '' }) {
  if (!query || !query.trim()) {
    return <span className={className}>{text}</span>;
  }

  const segments = getSearchSegments(text, query);
  return (
    <span className={className}>
      {segments.map((segment, index) =>
        segment.match ? (
          <mark key={index} className="rt-mark">
            {segment.text}
          </mark>
        ) : (
          <React.Fragment key={index}>{segment.text}</React.Fragment>
        )
      )}
    </span>
  );
}
