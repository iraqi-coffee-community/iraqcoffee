import React, { useMemo } from 'react';
import { generateQrMatrix } from '../../lib/canvasExport';

interface QrCodeSvgProps {
  value: string;
  size?: number;
  fgColor?: string;
  bgColor?: string;
  label?: string;
}

export const QrCodeSvg: React.FC<QrCodeSvgProps> = ({
  value,
  size = 112,
  fgColor = '#2A1A14',
  bgColor = '#FFFDF9',
  label = 'رمز QR للعضوية',
}) => {
  const matrix = useMemo(() => generateQrMatrix(value, 21), [value]);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${matrix.length} ${matrix.length}`}
      className="rounded-xl p-2 border border-[#E6D8C6] shrink-0"
      style={{ backgroundColor: bgColor }}
      role="img"
      aria-label={label}
    >
      {matrix.map((row, r) =>
        row.map((dark, c) =>
          dark ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill={fgColor} /> : null
        )
      )}
    </svg>
  );
};
