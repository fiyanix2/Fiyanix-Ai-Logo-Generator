
export type ImageSize = '1K' | '2K' | '4K';
export type LogoStyle = 'Minimalist' | 'Modern' | '3D' | 'Vintage' | 'Mascot' | 'Abstract';
export type LogoLayout = 'Icon Only' | 'Combined' | 'Wordmark';

export interface ColorPalette {
  name: string;
  primary: string;
  secondary: string;
  isCustom?: boolean;
}

export interface LogoRequest {
  brandName: string;
  description: string;
  size: ImageSize;
  style: LogoStyle;
  layout: LogoLayout;
  colors: ColorPalette;
}

export interface GeneratedLogo {
  id: string;
  url: string;
  prompt: string;
  brandName: string;
  layout: LogoLayout;
  timestamp: number;
}
