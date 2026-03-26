import { GoogleGenAI, Type } from "@google/genai";
import { CropRecommendation, DiseaseDetection } from "../type";

const apiKey="AIzaSyAnnzvgk9EIGKDCuBQKGFaMQtNBlNLILyk"
const ai = new GoogleGenAI({ apiKey: apiKey});

export async function translateUI(
  labels: string[],
  language: string
): Promise<Record<string, string>> {
  if (language === 'English') {
    return labels.reduce((acc, label) => ({ ...acc, [label]: label }), {});
  }

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Translate the following UI labels into ${language}. Return a JSON object where keys are the original English labels and values are the translations.
    Labels: ${labels.join(', ')}`,
    config: {
      responseMimeType: "application/json",
    }
  });
  
  try {
    return JSON.parse(response.text);
  } catch (e) {
    console.error("Translation failed", e);
    return labels.reduce((acc, label) => ({ ...acc, [label]: label }), {});
  }
}

export async function getCropRecommendation(
  soilType: string,
  location: string,
  season: string,
  weather: string,
  language: string
): Promise<CropRecommendation> {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `As an expert agricultural advisor, recommend the best crops for a farmer with:
    - Soil Type: ${soilType}
    - Location: ${location}
    - Current Season: ${season}
    - Current Weather: ${weather}
    
    Provide the response in ${language} using natural, localized phrasing (in their own words).`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          crops: { type: Type.ARRAY, items: { type: Type.STRING } },
          fertilizers: { type: Type.ARRAY, items: { type: Type.STRING } },
          irrigation: { type: Type.STRING },
          reasoning: { type: Type.STRING },
          advice: { type: Type.STRING }
        },
        required: ["crops", "fertilizers", "irrigation", "reasoning", "advice"]
      }
    }
  });
  return JSON.parse(response.text);
}

export async function detectCropDisease(
  base64Image: string,
  language: string
): Promise<DiseaseDetection> {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: {
      parts: [
        { inlineData: { data: base64Image, mimeType: "image/jpeg" } },
        { text: `Analyze this crop image for diseases. Provide output in ${language}.` }
      ]
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          diseaseName: { type: Type.STRING },
          cause: { type: Type.STRING },
          treatment: { type: Type.STRING },
          pesticides: { type: Type.ARRAY, items: { type: Type.STRING } }
        },
        required: ["diseaseName", "cause", "treatment", "pesticides"]
      }
    }
  });
  return JSON.parse(response.text);
}

export async function getCropDemand(
  location: string,
  language: string
): Promise<any> {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Analyze the market demand for major crops in ${location} for the upcoming 3 to 4 months. 
    Provide:
    - Top 5 crops with high expected demand
    - Reasons for demand (seasonal, festivals, export, etc.)
    - Estimated price trends (rising, stable, falling)
    - Advice for farmers on what to sow now for maximum profit in 4 months.
    
    Output in ${language} using natural, conversational phrasing.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          topCrops: { 
            type: Type.ARRAY, 
            items: { 
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                demandLevel: { type: Type.STRING, description: "High, Medium, Low" },
                reason: { type: Type.STRING },
                priceTrend: { type: Type.STRING }
              },
              required: ["name", "demandLevel", "reason", "priceTrend"]
            } 
          },
          generalAdvice: { type: Type.STRING },
          marketOutlook: { type: Type.STRING }
        },
        required: ["topCrops", "generalAdvice", "marketOutlook"]
      }
    }
  });
  return JSON.parse(response.text);
}

export async function getCropDetails(
  cropName: string,
  language: string
): Promise<any> {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Provide extremely detailed agricultural information for the crop: ${cropName}. 
    Include:
    - Best places to grow (specific regions)
    - Best month to grow (ideal sowing month)
    - Detailed time required (sowing to harvest stages)
    - Estimated cost per quintal (current market range)
    - Comprehensive suggestions for growing (soil prep, pest control, harvesting)
    - Future demand analysis (market trends)
    - Common challenges and solutions
    
    Output in ${language} using natural, conversational phrasing.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          bestPlaces: { type: Type.ARRAY, items: { type: Type.STRING } },
          bestMonth: { type: Type.STRING },
          timeRequired: { type: Type.STRING },
          costPerQuintal: { type: Type.STRING },
          suggestions: { type: Type.STRING },
          futureDemand: { type: Type.STRING },
          challenges: { type: Type.STRING }
        },
        required: ["bestPlaces", "bestMonth", "timeRequired", "costPerQuintal", "suggestions", "futureDemand", "challenges"]
      }
    }
  });
  return JSON.parse(response.text);
}
