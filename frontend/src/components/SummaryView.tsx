import React from 'react';

interface SummaryViewProps {
  points: string[];
}

const SummaryView: React.FC<SummaryViewProps> = ({ points }) => {
  if (!points.length) return null;

  return (
    <div className="animate-slide-down mt-3">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-brand-400 mb-2">
        📝 Summary Notes
      </h4>
      <ul className="space-y-1.5">
        {points.map((point, i) => (
          <li
            key={i}
            className="flex gap-2 text-sm text-surface-200/80 leading-relaxed"
          >
            <span className="text-brand-400 mt-0.5 shrink-0">•</span>
            <span>{point}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default SummaryView;
