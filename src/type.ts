export interface UserProfile {
  uid: string;
  name: string;
  phone: string;
  preferredLanguage: 'Kannada' | 'English' | 'Hindi' | 'Telugu' | 'Malayalam';
  location?: { latitude: number; longitude: number };
}

export interface CropListing {
  id?: string;
  uid: string;
  farmerName: string;
  phone: string;
  cropName: string;
  quantity: number;
  pricePerKg: number;
  grade: string;
  color: string;
  location: string;
  createdAt: string;
}

export interface ProfitLossData {
  cropName: string;
  weight: number;
  costPrice: number;
  marketPrice: number;
  revenue: number;
  expense: number;
  profit: number;
}

export interface WeatherData {
  temp: number;
  humidity: number;
  windSpeed: number;
  description: string;
  location?: string;
  forecast?: ForecastDay[];
}

export interface ForecastDay {
  date: string;
  temp: number;
  description: string;
  rainChance: number;
}

export interface CropRecommendation {
  crops: string[];
  fertilizers: string[];
  irrigation: string;
  reasoning: string;
  advice: string;
}

export interface DiseaseDetection {
  diseaseName: string;
  cause: string;
  treatment: string;
  pesticides: string[];
}

export interface CropDemand {
  topCrops: {
    name: string;
    demandLevel: string;
    reason: string;
    priceTrend: string;
  }[];
  generalAdvice: string;
  marketOutlook: string;
}
