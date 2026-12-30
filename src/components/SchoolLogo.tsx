import React from 'react';

interface SchoolLogoProps {
  logoDataUrl?: string;
  size?: number;
  className?: string;
}

export const SchoolLogo: React.FC<SchoolLogoProps> = ({
  logoDataUrl,
  size = 44,
  className = '',
}) => {
  const src = logoDataUrl || '/logo-mim-basin.png?v=2';

  return (
    <img
      src={src}
      alt="Logo Resmi MI Muhammadiyah Basin Terakreditasi A"
      width={size}
      height={size}
      className={`school-logo-img ${className}`}
      style={{
        width: size,
        height: size,
        objectFit: 'contain',
        flexShrink: 0,
      }}
    />
  );
};
