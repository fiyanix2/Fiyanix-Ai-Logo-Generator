
import React, { useRef } from 'react';
import { GeneratedLogo } from '../types';
import { Button } from './Button';

interface LogoDisplayProps {
  logo: GeneratedLogo;
  onClear: () => void;
}

export const LogoDisplay: React.FC<LogoDisplayProps> = ({ logo, onClear }) => {
  const imgRef = useRef<HTMLImageElement>(null);

  const downloadFile = (href: string, filename: string) => {
    const link = document.createElement('a');
    link.href = href;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleStandardDownload = () => {
    downloadFile(logo.url, `fiyanix-${logo.brandName}-${logo.id}.png`);
  };

  const handleTransparentDownload = () => {
    const img = imgRef.current;
    if (!img) return;

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(img, 0, 0);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    // Simple background removal (assuming white or near-white background)
    // AI usually outputs white bg if requested
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      // If pixel is very bright (white/near-white), make it transparent
      if (r > 240 && g > 240 && b > 240) {
        data[i + 3] = 0;
      }
    }

    ctx.putImageData(imageData, 0, 0);
    downloadFile(canvas.toDataURL('image/png'), `fiyanix-${logo.brandName}-transparent.png`);
  };

  const handleSVGDownload = () => {
    const svgContent = `
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <rect width="100%" height="100%" fill="none"/>
  <image href="${logo.url}" x="0" y="0" width="1024" height="1024" />
</svg>`;
    const blob = new Blob([svgContent], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    downloadFile(url, `fiyanix-${logo.brandName}.svg`);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-4 md:p-8 animate-in fade-in zoom-in duration-500">
      <div className="w-full max-w-4xl grid md:grid-cols-2 gap-8 bg-zinc-900/50 rounded-[2.5rem] p-6 md:p-10 border border-zinc-800 shadow-2xl backdrop-blur-xl">
        
        {/* Preview Area */}
        <div className="relative group aspect-square bg-white rounded-3xl overflow-hidden shadow-inner flex items-center justify-center border-4 border-zinc-800">
          <img 
            ref={imgRef}
            src={logo.url} 
            alt="Generated Logo" 
            className="w-full h-full object-contain"
            crossOrigin="anonymous"
          />
          <div className="absolute top-4 left-4">
            <span className="bg-orange-600 text-black px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
              {logo.layout}
            </span>
          </div>
        </div>

        {/* Controls Area */}
        <div className="flex flex-col justify-between space-y-8">
          <div>
            <h2 className="text-3xl font-black text-white mb-2">Logo Ready.</h2>
            <p className="text-zinc-400 text-sm leading-relaxed mb-6">
              Your brand identity for <span className="text-orange-500 font-bold">{logo.brandName}</span> is complete. Choose your preferred export format below.
            </p>
            
            <div className="grid grid-cols-1 gap-3">
              <div className="space-y-2">
                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-tighter">Professional Exports</p>
                <div className="grid grid-cols-2 gap-2">
                   <Button onClick={handleStandardDownload} variant="primary" className="text-xs h-12">
                     PNG (High Res)
                   </Button>
                   <Button onClick={handleTransparentDownload} variant="outline" className="text-xs h-12">
                     PNG (Transparent)
                   </Button>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-tighter">Vector & Source</p>
                <Button onClick={handleSVGDownload} variant="secondary" className="w-full text-xs h-12 border border-zinc-700">
                  Export as SVG
                </Button>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-zinc-800 flex items-center justify-between">
            <button 
              onClick={onClear}
              className="text-zinc-500 hover:text-orange-500 transition-colors text-sm font-bold flex items-center gap-2"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              Create Another
            </button>
            <div className="text-[10px] text-zinc-600 font-mono">ID: {logo.id}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
