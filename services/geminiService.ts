
import { GoogleGenAI } from "@google/genai";
import { LogoRequest } from "../types";

// Standardizing logo generation using Gemini models. 
// Uses gemini-2.5-flash-image for 1K and gemini-3-pro-image-preview for 2K/4K high-quality outputs.
export const generateLogo = async (request: LogoRequest): Promise<string> => {
  // Always create a new GoogleGenAI instance right before making an API call to ensure current key is used
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const isHighRes = request.size === '2K' || request.size === '4K';
  const modelName = isHighRes ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image';

  let layoutPrompt = "";
  if (request.layout === 'Icon Only') {
    layoutPrompt = `Create a standalone unique logo icon with NO text. The icon should be central and represent the brand conceptually.`;
  } else if (request.layout === 'Wordmark') {
    layoutPrompt = `Create a typography-focused logo featuring the text "${request.brandName}". Use custom elegant font style, no separate icon.`;
  } else {
    layoutPrompt = `Create a combined logo featuring both a unique icon and the text "${request.brandName}". The icon should be positioned above or beside the text in a balanced composition.`;
  }

  const colorPrompt = `The color scheme MUST be ${request.colors.primary} and ${request.colors.secondary}. Use these two colors exclusively for the logo elements.`;

  const prompt = `A professional, high-end ${request.style} logo. 
    Brand Name: "${request.brandName}". 
    Description: ${request.description}. 
    ${layoutPrompt}
    ${colorPrompt}
    Style details: clean lines, vector art style, solid white background (for transparency processing), professional branding quality, centered composition.`;

  try {
    const config: any = {
      imageConfig: {
        aspectRatio: "1:1",
      },
    };

    // The imageSize parameter is specifically supported by gemini-3-pro-image-preview
    if (isHighRes) {
      config.imageConfig.imageSize = request.size;
    }

    const response = await ai.models.generateContent({
      model: modelName,
      contents: {
        parts: [{ text: prompt }],
      },
      config,
    });

    if (!response.candidates || response.candidates.length === 0) {
      throw new Error("No logo was generated. Please adjust your description.");
    }

    // Response for images may contain both text and image parts; iterate through to find inlineData
    const parts = response.candidates[0].content.parts;
    for (const part of parts) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }

    throw new Error("Logo generation successful but no image data returned.");
  } catch (error: any) {
    // Guidelines: Reset key selection if the request fails with "Requested entity was not found"
    if (error.message?.includes("Requested entity was not found")) {
      throw new Error("API_KEY_RESET_REQUIRED");
    }
    console.error("Gemini Image Generation Error:", error);
    throw error;
  }
};
