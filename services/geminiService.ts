
import { GoogleGenAI } from "@google/genai";
import { LogoRequest } from "../types";

export const generateLogo = async (request: LogoRequest): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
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
    Style details: clean lines, vector art style, solid white background (for transparency processing), professional branding quality, 8k resolution, centered composition.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-image-preview',
      contents: {
        parts: [{ text: prompt }],
      },
      config: {
        imageConfig: {
          aspectRatio: "1:1",
          imageSize: request.size,
        },
      },
    });

    if (!response.candidates || response.candidates.length === 0) {
      throw new Error("No logo was generated. Please try a different description.");
    }

    const parts = response.candidates[0].content.parts;
    for (const part of parts) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }

    throw new Error("No image data found in the response.");
  } catch (error: any) {
    if (error.message?.includes("Requested entity was not found")) {
      throw new Error("API_KEY_RESET_REQUIRED");
    }
    console.error("Gemini Generation Error:", error);
    throw error;
  }
};
