import React from 'react';
import { ItemType } from '../game/types';

export const ResourceIcon: React.FC<{ item: ItemType; className?: string }> = ({
  item,
  className = 'w-4 h-4',
}) => {
  switch (item) {
    case ItemType.Biomassa:
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M5 19c4-1 9-4 13-13-4 1-9 4-13 13Z"
            fill="#84cc16"
            fillOpacity="0.35"
            stroke="#4d7c0f"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M5 19c3-3 6-6 9-9"
            stroke="#4d7c0f"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case ItemType.Pupuk:
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="9" cy="14" r="4" fill="#22c55e" fillOpacity="0.32" stroke="#15803d" strokeWidth="2" />
          <circle cx="15.5" cy="11.5" r="3.5" fill="#22c55e" fillOpacity="0.32" stroke="#15803d" strokeWidth="2" />
          <path d="M12 7V4m0 0-2 1.5M12 4l2 1.5" stroke="#15803d" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case ItemType.TBS:
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <ellipse cx="12" cy="13.5" rx="6.5" ry="7" fill="#fb923c" fillOpacity="0.35" stroke="#c2410c" strokeWidth="2" />
          <circle cx="10" cy="12" r="1.3" fill="#c2410c" />
          <circle cx="14" cy="12" r="1.3" fill="#c2410c" />
          <circle cx="12" cy="15.5" r="1.3" fill="#c2410c" />
          <path d="M12 6.5V3.5M9.5 5l2.5 1.5L14.5 5" stroke="#15803d" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case ItemType.CPO:
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3.5c3.5 4.8 6 8.1 6 11.2a6 6 0 1 1-12 0c0-3.1 2.5-6.4 6-11.2Z"
            fill="#fbbf24"
            fillOpacity="0.4"
            stroke="#b45309"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M10 15.5a2.5 2.5 0 0 0 2.5 2" stroke="#fef3c7" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case ItemType.Energi:
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M13 2.5 5.5 13h6l-1 8.5L18.5 11h-6l.5-8.5Z"
            fill="#facc15"
            fillOpacity="0.45"
            stroke="#a16207"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
};
