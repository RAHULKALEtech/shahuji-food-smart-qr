import React from 'react';
import { useBlobUrl } from '../../hooks/useBlobUrl';

interface BrandLogoProps {
  logoBlobId?: string;
  size?: 'sm' | 'md' | 'lg';
  light?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  logoBlobId,
  size = 'md',
  light = false,
}) => {
  const logoUrl = useBlobUrl(logoBlobId);
  const dims =
    size === 'lg' ? 'h-14 w-14' : size === 'sm' ? 'h-9 w-9' : 'h-11 w-11';

  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt="SHAHUJI FOOD Logo"
        className={`${dims} rounded-xl object-cover ring-2 ${
          light ? 'ring-gold/50 bg-white' : 'ring-forest-200 bg-white'
        } shadow-sm shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${dims} rounded-xl flex items-center justify-center shrink-0 shadow-sm ${
        light
          ? 'bg-cream-100 text-forest-800 ring-2 ring-gold/60'
          : 'bg-forest-800 text-cream-100 ring-2 ring-forest-600/20'
      }`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 40 40"
        className="w-7 h-7"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M20 5C12.5 5 8 10.2 8 16.5C8 23.5 14 27 20 34C26 27 32 23.5 32 16.5C32 10.2 27.5 5 20 5Z"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M20 11V28M20 17C16.5 17 14 14.8 14 12.5M20 21C23.5 21 26 18.8 26 16.5"
          stroke="#C59B4E"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};
