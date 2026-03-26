import React, { useState, useEffect, useRef } from 'react';
import clsx from 'clsx';
import { auth, db } from './firebase';
import { 
  onAuthStateChanged, 
  signInWithPopup,
  GoogleAuthProvider,
  User
} from 'firebase/auth';
import { 
  doc, 
  setDoc, 
  getDoc, 
  collection, 
  addDoc, 
  onSnapshot, 
  query, 
  orderBy 
} from 'firebase/firestore';
import { 
  Mic, 
  MicOff, 
  Cloud, 
  Sprout, 
  Bug, 
  ShoppingBag, 
  Search, 
  User as UserIcon,
  Languages,
  Camera,
  ArrowRight,
  Volume2,
  Loader2,
  LogIn,
  Bell,
  TrendingUp,
  Plus,
  Phone,
  MessageCircle,
  MapPin,
  X,
  UserCircle,
  AlertTriangle,
  Droplets,
  Wind,
  CloudRain,
  Sun
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie
} from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import { UserProfile, CropListing, WeatherData, CropRecommendation, DiseaseDetection, CropDemand } from './type';
import { getCropRecommendation, detectCropDisease, getCropDetails, getCropDemand } from './services/geminiServices';
import Markdown from 'react-markdown';
import { cn } from './lib/utils';

// --- Voice Service ---
const useVoice = (language: string) => {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const recognitionRef = useRef<any>(null);
  const timerRef = useRef<any>(null);

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {}
      }
      
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;
      
      const langMap: Record<string, string> = {
        'Kannada': 'kn-IN',
        'English': 'en-US',
        'Hindi': 'hi-IN',
        'Telugu': 'te-IN',
        'Malayalam': 'ml-IN'
      };
      recognitionRef.current.lang = langMap[language] || 'en-US';

      recognitionRef.current.onstart = () => {
        setIsListening(true);
        setInterimTranscript('');
        // Set a 30-second timer to stop listening
        timerRef.current = setTimeout(() => {
          recognitionRef.current?.stop();
        }, 30000);
      };

      recognitionRef.current.onresult = (event: any) => {
        let final = '';
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            final += event.results[i][0].transcript;
          } else {
            interim += event.results[i][0].transcript;
          }
        }
        if (final) {
          setTranscript(prev => (prev + ' ' + final).trim());
          setInterimTranscript('');
        } else {
          setInterimTranscript(interim);
        }
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error', event.error);
        setIsListening(false);
        if (timerRef.current) clearTimeout(timerRef.current);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
        setInterimTranscript('');
        if (timerRef.current) clearTimeout(timerRef.current);
      };
    }
    
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {}
      }
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [language]);

  const startListening = () => {
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch (e) {}
      return;
    }
    setTranscript('');
    setInterimTranscript('');
    try {
      recognitionRef.current?.start();
    } catch (e) {
      console.error('Failed to start speech recognition', e);
      setIsListening(false);
    }
  };

  const speak = (text: string) => {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const langMap: Record<string, string> = {
      'Kannada': 'kn-IN',
      'English': 'en-US',
      'Hindi': 'hi-IN',
      'Telugu': 'te-IN',
      'Malayalam': 'ml-IN'
    };
    utterance.lang = langMap[language] || 'en-US';
    window.speechSynthesis.speak(utterance);
  };

  return { isListening, transcript, interimTranscript, startListening, speak };
};

// --- Components ---

const AuthScreen = ({ onComplete }: { onComplete: (user: UserProfile) => void }) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'login' | 'profile'>('login');
  const [tempUser, setTempUser] = useState<User | null>(null);

  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const docRef = doc(db, 'users', result.user.uid);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        onComplete(docSnap.data() as UserProfile);
      } else {
        setTempUser(result.user);
        setName(result.user.displayName || '');
        setStep('profile');
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!name || !phone || !tempUser) return;
    setLoading(true);
    try {
      const profile: UserProfile = {
        uid: tempUser.uid,
        name,
        phone,
        preferredLanguage: 'English' // Default, will be updated in App
      };
      await setDoc(doc(db, 'users', tempUser.uid), profile);
      onComplete(profile);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col items-center justify-center p-6">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-white rounded-3xl shadow-xl p-8 space-y-6 border border-stone-200"
      >
        <div className="text-center space-y-2">
          <div className="w-16 h-16 bg-emerald-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Sprout className="w-8 h-8 text-emerald-600" />
          </div>
          <h1 className="text-3xl font-bold text-stone-900 tracking-tight">AgriSmart</h1>
          <p className="text-stone-500">
            {step === 'login' ? 'Sign in to continue' : 'Complete your profile'}
          </p>
        </div>

        {step === 'login' ? (
          <button 
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full bg-white hover:bg-stone-50 text-stone-700 font-semibold py-4 rounded-xl border border-stone-200 shadow-sm transition-all flex items-center justify-center gap-3"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (
              <>
                <LogIn className="w-5 h-5 text-emerald-600" />
                Sign in with Google
              </>
            )}
          </button>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-sm font-medium text-stone-700">Name</label>
              <input 
                type="text" 
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                placeholder="Enter your name"
              />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-stone-700">Phone Number</label>
              <input 
                type="tel" 
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                placeholder="Enter phone number"
              />
            </div>
            <button 
              onClick={handleSaveProfile}
              disabled={loading}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-4 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <>Complete Setup <ArrowRight className="w-5 h-5" /></>}
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
};

const SearchBar = ({ 
  value, 
  onChange, 
  onVoice, 
  isListening, 
  placeholder, 
  onClear,
  onSearch,
  transcript,
  interimTranscript
}: { 
  value: string; 
  onChange: (val: string) => void; 
  onVoice: () => void; 
  isListening: boolean; 
  placeholder: string;
  onClear: () => void;
  onSearch?: () => void;
  transcript?: string;
  interimTranscript?: string;
}) => (
  <div className="relative group">
    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400 group-focus-within:text-emerald-500 transition-colors" />
    <input 
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => e.key === 'Enter' && onSearch?.()}
      placeholder={placeholder}
      className="w-full pl-12 pr-24 py-4 bg-white rounded-2xl border border-stone-200 shadow-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-lg"
    />
    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
      {value && (
        <button onClick={onClear} className="p-2 hover:bg-stone-100 rounded-xl text-stone-400">
          <X className="w-5 h-5" />
        </button>
      )}
      <button 
        onClick={onVoice}
        className={clsx(
          "p-3 rounded-xl transition-all relative overflow-hidden",
          isListening ? "bg-red-100 text-red-600" : "bg-emerald-50 text-emerald-600 hover:bg-emerald-100"
        )}
      >
        {isListening && (
          <motion.div 
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 2, opacity: 0 }}
            transition={{ repeat: Infinity, duration: 1.5 }}
            className="absolute inset-0 bg-red-400 rounded-full"
          />
        )}
        {isListening ? <MicOff className="w-5 h-5 relative z-10" /> : <Mic className="w-5 h-5 relative z-10" />}
      </button>
    </div>
    {isListening && (interimTranscript || transcript) && (
      <div className="absolute top-full left-0 right-0 mt-2 p-4 bg-white rounded-2xl shadow-xl border border-stone-100 z-[60] animate-in fade-in slide-in-from-top-2">
        <p className="text-sm text-stone-400 font-bold uppercase tracking-widest mb-1 flex items-center gap-2">
          <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
          Listening...
        </p>
        <p className="text-stone-700 leading-relaxed">
          {transcript} <span className="text-stone-400">{interimTranscript}</span>
        </p>
      </div>
    )}
  </div>
);

export default function App() {
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'home' | 'weather' | 'crops' | 'disease' | 'market' | 'profit' | 'demand'>('home');
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [soilType, setSoilType] = useState('Red Soil');
  const [searchQuery, setSearchQuery] = useState('');
  const [cropResult, setCropResult] = useState<any>(null);
  const [diseaseResult, setDiseaseResult] = useState<DiseaseDetection | null>(null);
  const [demandResult, setDemandResult] = useState<CropDemand | null>(null);
  const [listings, setListings] = useState<CropListing[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [translations, setTranslations] = useState<Record<string, string>>({});
  const [showLanguagePicker, setShowLanguagePicker] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

  // Profit & Loss State
  const [plInputs, setPlInputs] = useState({
    cropName: '',
    weight: 0,
    costPrice: 0,
    marketPrice: 0
  });
  const [plData, setPlData] = useState<any[]>([]);

  // Market Form State
  const [showMarketForm, setShowMarketForm] = useState(false);
  const [marketForm, setMarketForm] = useState({
    cropName: '',
    quantity: 0,
    pricePerKg: 0,
    grade: 'A',
    color: '',
    farmerName: '',
    phone: '',
    location: ''
  });

  const { isListening, transcript, interimTranscript, startListening, speak } = useVoice(userProfile?.preferredLanguage || 'English');
  const prevIsListening = useRef(false);

  const t = (label: string) => translations[label] || label;

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        const docRef = doc(db, 'users', user.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const profile = docSnap.data() as UserProfile;
          setUserProfile(profile);
          // If it's a new user or language not set, show picker
          if (!profile.preferredLanguage) {
            setShowLanguagePicker(true);
          }
        }
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  useEffect(() => {
    const fetchTranslations = async () => {
      if (userProfile?.preferredLanguage && userProfile.preferredLanguage !== 'English') {
        const cacheKey = `agri_trans_${userProfile.preferredLanguage}`;
        const cached = localStorage.getItem(cacheKey);
        
        if (cached) {
          setTranslations(JSON.parse(cached));
        }

        const labels = [
          "Home", "Advisory", "Market", "Profit", "Disease", "Demand",
          "Weather", "Recommend", "Search for any crop...",
          "Crop Advisory", "Soil Type", "Get Recommendations",
          "Market Place", "Post Listing", "Crop Name", "Weight (kg)",
          "Price/kg (₹)", "Grade", "Color", "Post Now", "Recent Listings",
          "Nearby Buyers", "Profit & Loss Tracker", "Cost Price (₹/kg)",
          "Market Price (₹/kg)", "Calculate Profit", "Financial Overview",
          "Revenue", "Expense", "Profit", "Disease Detection",
          "Upload a photo of the affected crop area", "Choose photo",
          "Red Soil", "Black Soil", "Alluvial Soil", "Laterite Soil", "Desert Soil",
          "Hello", "Your smart farm assistant is ready. Ask me anything about your crops.",
          "Clear Search", "Time Required", "Cost/Quintal", "Best Places to Grow:", "Future Demand:",
          "Best Month", "Best month to grow is",
          "Call", "Chat", "away", "Select Language", "Cancel", "Details", 
          "Recommended Crops:", "Advice:", "Cause", "Treatment", "Recommended Pesticides:",
          "Search for crops, diseases, or market prices...",
          "Search for advisory...", "Search for market listings...", "Search for diseases...",
          "Search for any crop...", "Financial Overview", "Revenue", "Expense", "Profit",
          "Your crop has been listed successfully.",
          "Great! You are making a profit of",
          "rupees.",
          "You might face a loss of",
          "rupees. Consider waiting for better prices.",
          "Based on your",
          "and current weather, I recommend growing",
          "I found details for",
          "Best Month",
          "Best month to grow is",
          "Detected",
          "Fetching weather updates for you.",
          "Let me check the best crops for your soil.",
          "Opening the market for you.",
          "Please upload a photo of your crop.",
          "Rain Alert!",
          "Rain is expected in the next few days. Please take necessary precautions for your crops.",
          "1-Week Forecast",
          "Rain Chance",
          "Search for crops, diseases, or market prices...",
          "Crop Demand", "Upcoming 3-4 Months", "Demand Level", "Price Trend", "Market Outlook", "General Advice",
          "Checking market demand for you.", "High", "Medium", "Low", "Rising", "Stable", "Falling",
          "Analyze Demand", "Expert Advice", "Top Crops in Demand", "User Profile", "Name", "Phone Number", "Preferred Language", "Sign Out"
        ];
        
        try {
          const { translateUI } = await import('./services/geminiServices');
          const newTrans = await translateUI(labels, userProfile.preferredLanguage);
          setTranslations(newTrans);
          localStorage.setItem(cacheKey, JSON.stringify(newTrans));
        } catch (e) {
          console.error("Translation error", e);
        }
      } else {
        setTranslations({});
      }
    };

    fetchTranslations();
  }, [userProfile?.preferredLanguage]);

  useEffect(() => {
    // Initial weather mock with forecast
    const mockForecast = Array.from({ length: 7 }).map((_, i) => {
      const date = new Date();
      date.setDate(date.getDate() + i);
      return {
        date: date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
        temp: 28 + Math.floor(Math.random() * 10),
        description: i % 3 === 0 ? 'Rainy' : 'Sunny',
        rainChance: i % 3 === 0 ? 80 : 10
      };
    });
    setWeather({ 
      temp: 32, 
      humidity: 60, 
      windSpeed: 10, 
      description: "Sunny",
      location: "Your Farm",
      forecast: mockForecast
    });
  }, []);

  const hasRainAlert = weather?.forecast?.some(day => day.rainChance > 50);

  const handleLanguageChange = async (lang: UserProfile['preferredLanguage']) => {
    if (!userProfile) return;
    const updatedProfile = { ...userProfile, preferredLanguage: lang };
    setUserProfile(updatedProfile);
    await setDoc(doc(db, 'users', userProfile.uid), updatedProfile);
    setShowLanguagePicker(false);
  };

  useEffect(() => {
    if (activeTab === 'market') {
      const q = query(collection(db, 'listings'), orderBy('createdAt', 'desc'));
      const unsub = onSnapshot(q, (snap) => {
        setListings(snap.docs.map(d => ({ id: d.id, ...d.data() } as CropListing)));
      });
      return unsub;
    }
  }, [activeTab]);

  useEffect(() => {
    if (prevIsListening.current && !isListening && transcript) {
      handleVoiceCommand(transcript);
    }
    prevIsListening.current = isListening;
  }, [isListening, transcript]);

  const handleMarketVoice = (text: string) => {
    const lowerText = text.toLowerCase();
    const newForm = { ...marketForm };

    // Simple parsing logic
    if (lowerText.includes('name is')) {
      newForm.farmerName = text.split(/name is/i)[1]?.trim().split(' ')[0] || '';
    }
    if (lowerText.includes('phone is')) {
      newForm.phone = text.split(/phone is/i)[1]?.trim().split(' ')[0] || '';
    }
    if (lowerText.includes('location is') || lowerText.includes('from')) {
      newForm.location = text.split(/location is|from/i)[1]?.trim().split(' ')[0] || '';
    }
    if (lowerText.includes('selling') || lowerText.includes('crop is')) {
      newForm.cropName = text.split(/selling|crop is/i)[1]?.trim().split(' ')[0] || '';
    }
    if (lowerText.includes('quantity is') || lowerText.includes('weight is')) {
      const match = text.match(/(\d+)\s*(kg|kilogram)/i);
      if (match) newForm.quantity = Number(match[1]);
    }
    if (lowerText.includes('price is')) {
      const match = text.match(/price is\s*(\d+)/i);
      if (match) newForm.pricePerKg = Number(match[1]);
    }

    setMarketForm(newForm);
    speak(t("I've updated the form with the details I heard."));
  };

  const handleVoiceCommand = async (text: string) => {
    const lowerText = text.toLowerCase();
    
    if (activeTab === 'market' && showMarketForm) {
      handleMarketVoice(text);
      return;
    }

    if (lowerText.includes('weather')) {
      setActiveTab('weather');
      speak(t("Fetching weather updates for you."));
    } else if (lowerText.includes('grow') || lowerText.includes('recommend')) {
      setActiveTab('crops');
      speak(t("Let me check the best crops for your soil."));
    } else if (lowerText.includes('market') || lowerText.includes('price')) {
      setActiveTab('market');
      speak(t("Opening the market for you."));
    } else if (lowerText.includes('disease') || lowerText.includes('problem')) {
      setActiveTab('disease');
      speak(t("Please upload a photo of your crop."));
    } else if (lowerText.includes('demand') || lowerText.includes('future')) {
      setActiveTab('demand');
      speak(t("Checking market demand for you."));
      handleGetDemand();
    } else if (lowerText.includes('profit') || lowerText.includes('loss') || lowerText.includes('tracker')) {
      setActiveTab('profit');
      speak(t("Opening the profit and loss tracker."));
    } else if (lowerText.includes('home') || lowerText.includes('dashboard')) {
      setActiveTab('home');
      speak(t("Going back to home."));
    } else if (lowerText.includes('profile') || lowerText.includes('my details')) {
      setShowProfile(true);
      speak(t("Opening your profile."));
    } else if (lowerText.includes('language') || lowerText.includes('change language')) {
      setShowLanguagePicker(true);
      speak(t("Select your preferred language."));
    } else if (lowerText.includes('search')) {
      const crop = text.split('search')[1]?.trim();
      if (crop) {
        setSearchQuery(crop);
        handleSearch(crop);
      }
    } else if (text.length > 2) {
      setSearchQuery(text);
      handleSearch(text);
    }
  };

  const handlePostListing = async () => {
    if (!userProfile || !marketForm.cropName || !marketForm.quantity || !marketForm.pricePerKg) return;
    setIsProcessing(true);
    try {
      const listing = {
        ...marketForm,
        uid: userProfile.uid,
        createdAt: new Date().toISOString()
      };
      await addDoc(collection(db, 'listings'), listing);
      setShowMarketForm(false);
      setMarketForm({ 
        cropName: '', 
        quantity: 0, 
        pricePerKg: 0, 
        grade: 'A', 
        color: '',
        farmerName: '',
        phone: '',
        location: ''
      });
      speak(t("Your crop has been listed successfully."));
    } catch (error) {
      console.error(error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCalculatePL = () => {
    const revenue = plInputs.weight * plInputs.marketPrice;
    const expense = plInputs.weight * plInputs.costPrice;
    const profit = revenue - expense;
    
    const newData = [
      { name: 'Revenue', value: revenue, fill: '#10b981' },
      { name: 'Expense', value: expense, fill: '#ef4444' },
      { name: 'Profit', value: profit, fill: profit >= 0 ? '#3b82f6' : '#f97316' }
    ];
    setPlData(newData);
    
    if (profit > 0) {
      speak(`${t("Great! You are making a profit of")} ${profit} ${t("rupees.")}`);
    } else {
      speak(`${t("You might face a loss of")} ${Math.abs(profit)} ${t("rupees. Consider waiting for better prices.")}`);
    }
  };

  const [recommendation, setRecommendation] = useState<CropRecommendation | null>(null);
  const handleGetRecommendation = async () => {
    setIsProcessing(true);
    try {
      const res = await getCropRecommendation(
        soilType,
        'Your Region',
        'Current',
        weather?.description || 'Sunny',
        userProfile?.preferredLanguage || 'English'
      );
      setRecommendation(res);
      speak(`${t("Based on your")} ${t(soilType)} ${t("and current weather, I recommend growing")} ${res.crops.join(', ')}.`);
    } catch (error) {
      console.error(error);
    } finally {
      setIsProcessing(false);
    }
  };
  const handleSearch = async (query: string) => {
    if (!query) return;
    setIsProcessing(true);
    try {
      const result = await getCropDetails(query, userProfile?.preferredLanguage || 'English');
      setCropResult(result);
      speak(`${t("I found details for")} ${query}. ${t("Best month to grow is")} ${result.bestMonth}. ${result.suggestions}`);
    } catch (error) {
      console.error(error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleGetDemand = async () => {
    setIsProcessing(true);
    try {
      const res = await getCropDemand(
        'Your Region',
        userProfile?.preferredLanguage || 'English'
      );
      setDemandResult(res);
      speak(`${t("Market outlook:")} ${res.marketOutlook}`);
    } catch (error) {
      console.error(error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsProcessing(true);
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64 = (reader.result as string).split(',')[1];
      try {
        const result = await detectCropDisease(base64, userProfile?.preferredLanguage || 'English');
        setDiseaseResult(result);
        speak(`${t("Detected")} ${result.diseaseName}. ${result.treatment}`);
      } catch (error) {
        console.error(error);
      } finally {
        setIsProcessing(false);
      }
    };
    reader.readAsDataURL(file);
  };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-stone-50">
      <Loader2 className="w-10 h-10 animate-spin text-emerald-600" />
    </div>
  );

  if (!userProfile) return <AuthScreen onComplete={setUserProfile} />;

  return (
    <div className="min-h-screen bg-stone-50 pb-24 font-sans text-stone-900">
      {/* Header */}
      <header className="bg-white border-b border-stone-200 sticky top-0 z-50 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center">
            <Sprout className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="font-bold text-lg leading-tight">AgriSmart</h2>
            <button 
              onClick={() => setShowLanguagePicker(true)}
              className="text-xs text-stone-500 flex items-center gap-1 hover:text-emerald-600 transition-colors"
            >
              <Languages className="w-3 h-3" /> {userProfile.preferredLanguage}
            </button>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setShowProfile(true)}
            className="w-10 h-10 bg-stone-100 rounded-full flex items-center justify-center border-2 border-white shadow-sm overflow-hidden hover:bg-stone-200 transition-all"
          >
            <UserCircle className="w-8 h-8 text-stone-400" />
          </button>
        </div>
      </header>

      {/* Profile Modal */}
      {showProfile && userProfile && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/50 backdrop-blur-sm">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-3xl p-8 w-full max-w-md shadow-2xl space-y-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-stone-900">{t('User Profile')}</h2>
              <button onClick={() => setShowProfile(false)} className="p-2 hover:bg-stone-100 rounded-full">
                <X className="w-6 h-6 text-stone-400" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div className="flex items-center gap-4 p-4 bg-stone-50 rounded-2xl">
                <div className="w-12 h-12 bg-emerald-100 rounded-xl flex items-center justify-center">
                  <UserIcon className="w-6 h-6 text-emerald-600" />
                </div>
                <div>
                  <p className="text-xs font-bold text-stone-500 uppercase">{t('Name')}</p>
                  <p className="font-bold text-lg">{userProfile.name}</p>
                </div>
              </div>

              <div className="flex items-center gap-4 p-4 bg-stone-50 rounded-2xl">
                <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                  <Phone className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <p className="text-xs font-bold text-stone-500 uppercase">{t('Phone Number')}</p>
                  <p className="font-bold text-lg">{userProfile.phone}</p>
                </div>
              </div>

              <div className="flex items-center gap-4 p-4 bg-stone-50 rounded-2xl">
                <div className="w-12 h-12 bg-amber-100 rounded-xl flex items-center justify-center">
                  <Languages className="w-6 h-6 text-amber-600" />
                </div>
                <div>
                  <p className="text-xs font-bold text-stone-500 uppercase">{t('Preferred Language')}</p>
                  <p className="font-bold text-lg">{userProfile.preferredLanguage}</p>
                </div>
              </div>
            </div>

            <button 
              onClick={() => auth.signOut().then(() => setUserProfile(null))}
              className="w-full py-4 bg-red-50 text-red-600 font-bold rounded-2xl hover:bg-red-100 transition-all flex items-center justify-center gap-2"
            >
              <LogIn className="w-5 h-5 rotate-180" /> {t('Sign Out')}
            </button>
          </motion.div>
        </div>
      )}

      {/* Language Picker Modal */}
      {showLanguagePicker && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/50 backdrop-blur-sm">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-3xl p-8 w-full max-w-md shadow-2xl space-y-6"
          >
            <h2 className="text-2xl font-bold text-stone-900">{t('Select Language')}</h2>
            <div className="grid grid-cols-1 gap-3">
              {['English', 'Kannada', 'Hindi', 'Telugu', 'Malayalam'].map((lang) => (
                <button
                  key={lang}
                  onClick={() => handleLanguageChange(lang as any)}
                  className={clsx(
                    "w-full p-4 rounded-2xl text-left font-semibold transition-all border-2",
                    userProfile?.preferredLanguage === lang 
                      ? "bg-emerald-50 border-emerald-500 text-emerald-700" 
                      : "bg-stone-50 border-transparent text-stone-600 hover:bg-stone-100"
                  )}
                >
                  {lang}
                </button>
              ))}
            </div>
            <button 
              onClick={() => setShowLanguagePicker(false)}
              className="w-full py-4 text-stone-500 font-medium"
            >
              {t('Cancel')}
            </button>
          </motion.div>
        </div>
      )}

      <main className="max-w-2xl mx-auto p-6 space-y-6">
        <AnimatePresence mode="wait">
          {activeTab === 'home' && (
            <motion.div 
              key="home"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <SearchBar 
                value={searchQuery}
                onChange={setSearchQuery}
                onVoice={startListening}
                isListening={isListening}
                transcript={transcript}
                interimTranscript={interimTranscript}
                placeholder={t("Search for crops, diseases, or market prices...")}
                onClear={() => setSearchQuery('')}
                onSearch={() => handleSearch(searchQuery)}
              />

              {hasRainAlert && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="bg-amber-50 border border-amber-200 rounded-3xl p-4 flex items-start gap-4"
                >
                  <div className="w-10 h-10 bg-amber-100 rounded-2xl flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-6 h-6 text-amber-600" />
                  </div>
                  <div>
                    <h4 className="font-bold text-amber-900">{t('Rain Alert!')}</h4>
                    <p className="text-sm text-amber-700">{t('Rain is expected in the next few days. Please take necessary precautions for your crops.')}</p>
                  </div>
                </motion.div>
              )}

              {cropResult ? (
                <div className="bg-white rounded-3xl p-6 shadow-sm border border-stone-200 space-y-4">
                  <h3 className="text-xl font-bold text-emerald-700">{searchQuery} {t('Details')}</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-stone-50 rounded-2xl">
                      <p className="text-xs text-stone-500 uppercase font-bold tracking-wider">{t('Best Month')}</p>
                      <p className="font-semibold">{cropResult.bestMonth}</p>
                    </div>
                    <div className="p-4 bg-stone-50 rounded-2xl">
                      <p className="text-xs text-stone-500 uppercase font-bold tracking-wider">{t('Time Required')}</p>
                      <p className="font-semibold">{cropResult.timeRequired}</p>
                    </div>
                    <div className="p-4 bg-stone-50 rounded-2xl">
                      <p className="text-xs text-stone-500 uppercase font-bold tracking-wider">{t('Cost/Quintal')}</p>
                      <p className="font-semibold">{cropResult.costPerQuintal}</p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm font-bold">{t('Best Places to Grow:')}</p>
                    <div className="flex flex-wrap gap-2">
                      {cropResult.bestPlaces.map((p: string) => (
                        <span key={p} className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-sm">{p}</span>
                      ))}
                    </div>
                  </div>
                  <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100">
                    <p className="text-sm font-bold text-emerald-800">{t('Future Demand:')}</p>
                    <p className="text-sm text-emerald-700">{cropResult.futureDemand}</p>
                  </div>
                  <div className="prose prose-stone text-sm">
                    <Markdown>{cropResult.suggestions}</Markdown>
                  </div>
                  <button 
                    onClick={() => setCropResult(null)}
                    className="w-full py-3 text-stone-500 font-medium hover:text-stone-700"
                  >
                    {t('Clear Search')}
                  </button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2 bg-gradient-to-br from-emerald-600 to-teal-700 rounded-3xl p-8 text-white shadow-lg shadow-emerald-100">
                      <h3 className="text-2xl font-bold mb-2">{t('Hello')}, {userProfile?.name}!</h3>
                      <p className="opacity-90">{t('Your smart farm assistant is ready. Ask me anything about your crops.')}</p>
                    </div>
                    <button onClick={() => setActiveTab('weather')} className="bg-white p-6 rounded-3xl shadow-sm border border-stone-200 flex flex-col items-center gap-3 hover:border-emerald-500 transition-colors">
                      <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center">
                        <Cloud className="w-6 h-6 text-blue-600" />
                      </div>
                      <span className="font-bold">{t('Weather')}</span>
                    </button>
                    <button onClick={() => setActiveTab('crops')} className="bg-white p-6 rounded-3xl shadow-sm border border-stone-200 flex flex-col items-center gap-3 hover:border-emerald-500 transition-colors">
                      <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center">
                        <Sprout className="w-6 h-6 text-emerald-600" />
                      </div>
                      <span className="font-bold">{t('Recommend')}</span>
                    </button>
                    <button onClick={() => setActiveTab('disease')} className="bg-white p-6 rounded-3xl shadow-sm border border-stone-200 flex flex-col items-center gap-3 hover:border-emerald-500 transition-colors">
                      <div className="w-12 h-12 bg-red-50 rounded-2xl flex items-center justify-center">
                        <Bug className="w-6 h-6 text-red-600" />
                      </div>
                      <span className="font-bold">{t('Disease')}</span>
                    </button>
                    <button onClick={() => setActiveTab('market')} className="bg-white p-6 rounded-3xl shadow-sm border border-stone-200 flex flex-col items-center gap-3 hover:border-emerald-500 transition-colors">
                      <div className="w-12 h-12 bg-amber-50 rounded-2xl flex items-center justify-center">
                        <ShoppingBag className="w-6 h-6 text-amber-600" />
                      </div>
                      <span className="font-bold">{t('Market')}</span>
                    </button>
                  </div>

                  {weather?.forecast && (
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-stone-200 space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-bold text-stone-900">{t('1-Week Forecast')}</h3>
                        {weather.location && (
                          <div className="flex items-center gap-1 text-stone-500">
                            <MapPin className="w-4 h-4" />
                            <span className="text-xs font-bold uppercase">{weather.location}</span>
                          </div>
                        )}
                      </div>
                      <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide">
                        {weather.forecast.map((day, i) => (
                          <div key={i} className="flex-shrink-0 w-24 bg-stone-50 rounded-2xl p-3 text-center space-y-2 border border-stone-100">
                            <p className="text-[10px] font-bold text-stone-500 uppercase">{day.date.split(',')[0]}</p>
                            <div className="flex justify-center">
                              {day.description === 'Rainy' ? <Cloud className="w-6 h-6 text-blue-500" /> : <Cloud className="w-6 h-6 text-amber-500" />}
                            </div>
                            <p className="font-bold text-stone-900">{day.temp}°</p>
                            <div className="space-y-1">
                              <p className="text-[8px] text-stone-400 font-bold uppercase">{t('Rain Chance')}</p>
                              <p className="text-[10px] font-bold text-blue-600">{day.rainChance}%</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </motion.div>
          )}

          {activeTab === 'weather' && (
            <motion.div 
              key="weather"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-6"
            >
              <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-3xl p-8 text-white shadow-lg space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-3xl font-bold">{weather?.temp}°C</h3>
                    <p className="opacity-90 font-medium">{t(weather?.description || 'Sunny')}</p>
                  </div>
                  <Cloud className="w-16 h-16 opacity-50" />
                </div>
                
                <div className="flex items-center gap-2 text-blue-100">
                  <MapPin className="w-4 h-4" />
                  <span className="font-bold uppercase tracking-wider">{weather?.location || t('Your Farm')}</span>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/20">
                  <div className="flex items-center gap-3">
                    <Droplets className="w-5 h-5 opacity-70" />
                    <div>
                      <p className="text-[10px] uppercase font-bold opacity-70">{t('Humidity')}</p>
                      <p className="font-bold">{weather?.humidity}%</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Wind className="w-5 h-5 opacity-70" />
                    <div>
                      <p className="text-[10px] uppercase font-bold opacity-70">{t('Wind')}</p>
                      <p className="font-bold">{weather?.windSpeed} km/h</p>
                    </div>
                  </div>
                </div>
              </div>

              {weather?.forecast && (
                <div className="bg-white rounded-3xl p-6 shadow-sm border border-stone-200 space-y-4">
                  <h3 className="text-lg font-bold text-stone-900">{t('Daily Forecast')}</h3>
                  <div className="space-y-3">
                    {weather.forecast.map((day, i) => (
                      <div key={i} className="flex items-center justify-between p-4 bg-stone-50 rounded-2xl border border-stone-100">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-sm">
                            {day.description === 'Rainy' ? <CloudRain className="w-5 h-5 text-blue-500" /> : <Sun className="w-5 h-5 text-amber-500" />}
                          </div>
                          <div>
                            <p className="font-bold text-stone-900">{day.date}</p>
                            <p className="text-xs text-stone-500">{t(day.description)}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-stone-900">{day.temp}°</p>
                          <p className="text-[10px] font-bold text-blue-600">{day.rainChance}% {t('Rain')}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'crops' && (
            <motion.div 
              key="crops"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-6"
            >
              <SearchBar 
                value={searchQuery}
                onChange={setSearchQuery}
                onVoice={startListening}
                isListening={isListening}
                transcript={transcript}
                interimTranscript={interimTranscript}
                placeholder={t("Search for any crop...")}
                onClear={() => setSearchQuery('')}
              />

              <div className="bg-white rounded-3xl p-8 shadow-sm border border-stone-200 space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-2xl font-bold">{t('Crop Advisory')}</h3>
                  <Sprout className="w-8 h-8 text-emerald-600" />
                </div>
                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-stone-700">{t('Soil Type')}</label>
                    <div className="grid grid-cols-2 gap-2">
                      {['Red Soil', 'Black Soil', 'Alluvial Soil', 'Laterite Soil', 'Desert Soil'].map((type) => (
                        <button
                          key={type}
                          onClick={() => setSoilType(type)}
                          className={clsx(
                            "px-4 py-3 rounded-xl text-sm font-semibold transition-all border-2",
                            soilType === type 
                              ? "bg-emerald-50 border-emerald-500 text-emerald-700" 
                              : "bg-stone-50 border-transparent text-stone-600 hover:bg-stone-100"
                          )}
                        >
                          {t(type)}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button 
                    onClick={handleGetRecommendation}
                    disabled={isProcessing}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-4 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2"
                  >
                    {isProcessing ? <Loader2 className="w-5 h-5 animate-spin" /> : t("Get Recommendations")}
                  </button>
                </div>
              </div>

              {recommendation && (
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white rounded-3xl p-8 shadow-sm border border-stone-200 space-y-6"
                >
                  <div className="space-y-2">
                    <h4 className="text-lg font-bold text-emerald-800">{t('Recommended Crops:')}</h4>
                    <div className="flex flex-wrap gap-2">
                      {recommendation.crops.map(c => (
                        <span key={c} className="px-4 py-2 bg-emerald-50 text-emerald-700 rounded-xl font-bold border border-emerald-100">{c}</span>
                      ))}
                    </div>
                  </div>
                  <div className="prose prose-stone text-sm">
                    <Markdown>{recommendation.reasoning}</Markdown>
                  </div>
                  <div className="p-4 bg-amber-50 rounded-2xl border border-amber-100">
                    <p className="text-sm font-bold text-amber-800">{t('Advice:')}</p>
                    <p className="text-sm text-amber-700">{recommendation.advice}</p>
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}

          {activeTab === 'market' && (
            <motion.div 
              key="market"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-6"
            >
              <SearchBar 
                value={searchQuery}
                onChange={setSearchQuery}
                onVoice={startListening}
                isListening={isListening}
                transcript={transcript}
                interimTranscript={interimTranscript}
                placeholder={t("Search for any crop...")}
                onClear={() => setSearchQuery('')}
              />

              <div className="flex items-center justify-between">
                <h3 className="text-2xl font-bold">{t('Market Place')}</h3>
                <button 
                  onClick={() => setShowMarketForm(!showMarketForm)}
                  className="bg-emerald-600 text-white px-4 py-2 rounded-xl font-bold flex items-center gap-2 shadow-md hover:bg-emerald-700 transition-all"
                >
                  <Plus className="w-5 h-5" /> {t('Post Listing')}
                </button>
              </div>

              {showMarketForm && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="bg-white rounded-3xl p-6 shadow-sm border border-stone-200 space-y-4 overflow-hidden"
                >
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-bold text-emerald-700">{t('Fill Details')}</h4>
                    <button 
                      onClick={startListening}
                      className={clsx(
                        "p-2 rounded-xl flex items-center gap-2 text-sm font-bold transition-all",
                        isListening ? "bg-red-100 text-red-600 animate-pulse" : "bg-emerald-50 text-emerald-600"
                      )}
                    >
                      {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                      {isListening ? t("Listening...") : t("Voice Assist")}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2 space-y-1">
                      <label className="text-xs font-bold text-stone-500 uppercase">{t('Farmer Name')}</label>
                      <input 
                        type="text" 
                        value={marketForm.farmerName}
                        onChange={(e) => setMarketForm({...marketForm, farmerName: e.target.value})}
                        className="w-full px-4 py-2 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                        placeholder="e.g. Ramesh"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-stone-500 uppercase">{t('Phone Number')}</label>
                      <input 
                        type="text" 
                        value={marketForm.phone}
                        onChange={(e) => setMarketForm({...marketForm, phone: e.target.value})}
                        className="w-full px-4 py-2 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                        placeholder="e.g. 9876543210"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-stone-500 uppercase">{t('Location')}</label>
                      <input 
                        type="text" 
                        value={marketForm.location}
                        onChange={(e) => setMarketForm({...marketForm, location: e.target.value})}
                        className="w-full px-4 py-2 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                        placeholder="e.g. Bangalore"
                      />
                    </div>
                    <div className="col-span-2 space-y-1">
                      <label className="text-xs font-bold text-stone-500 uppercase">{t('Crop Name')}</label>
                      <input 
                        type="text" 
                        value={marketForm.cropName}
                        onChange={(e) => setMarketForm({...marketForm, cropName: e.target.value})}
                        className="w-full px-4 py-2 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                        placeholder="e.g. Wheat"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-stone-500 uppercase">{t('Weight (kg)')}</label>
                      <input 
                        type="number" 
                        value={marketForm.quantity}
                        onChange={(e) => setMarketForm({...marketForm, quantity: Number(e.target.value)})}
                        className="w-full px-4 py-2 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-stone-500 uppercase">{t('Price/kg (₹)')}</label>
                      <input 
                        type="number" 
                        value={marketForm.pricePerKg}
                        onChange={(e) => setMarketForm({...marketForm, pricePerKg: Number(e.target.value)})}
                        className="w-full px-4 py-2 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-stone-500 uppercase">{t('Grade')}</label>
                      <select 
                        value={marketForm.grade}
                        onChange={(e) => setMarketForm({...marketForm, grade: e.target.value})}
                        className="w-full px-4 py-2 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                      >
                        <option>A</option>
                        <option>B</option>
                        <option>C</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-stone-500 uppercase">{t('Color')}</label>
                      <input 
                        type="text" 
                        value={marketForm.color}
                        onChange={(e) => setMarketForm({...marketForm, color: e.target.value})}
                        className="w-full px-4 py-2 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                        placeholder="e.g. Golden"
                      />
                    </div>
                  </div>
                  <button 
                    onClick={handlePostListing}
                    disabled={isProcessing}
                    className="w-full bg-emerald-600 text-white font-bold py-3 rounded-xl shadow-lg hover:bg-emerald-700 transition-all flex items-center justify-center gap-2"
                  >
                    {isProcessing ? <Loader2 className="w-5 h-5 animate-spin" /> : t("Post Now")}
                  </button>
                </motion.div>
              )}

              <div className="space-y-4">
                <h4 className="font-bold text-stone-500 uppercase text-xs tracking-widest">{t('Recent Listings')}</h4>
                {listings.map(l => (
                  <div key={l.id} className="bg-white p-5 rounded-3xl shadow-sm border border-stone-200 space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <h5 className="text-lg font-bold text-emerald-700">{l.cropName}</h5>
                        <p className="text-sm text-stone-500">{l.farmerName} • {l.location}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xl font-bold text-stone-900">₹{l.pricePerKg}/kg</p>
                        <p className="text-xs font-bold text-emerald-600 uppercase">{t('Grade')} {l.grade}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 pt-2">
                      <a href={`tel:${l.phone}`} className="flex-1 bg-emerald-50 text-emerald-700 py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-emerald-100 transition-all">
                        <Phone className="w-4 h-4" /> {t('Call')}
                      </a>
                      <button className="flex-1 bg-stone-50 text-stone-700 py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-stone-100 transition-all">
                        <MessageCircle className="w-4 h-4" /> {t('Chat')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-4">
                <h4 className="font-bold text-stone-500 uppercase text-xs tracking-widest">{t('Nearby Buyers')}</h4>
                {[
                  { name: 'Ramesh Trading Co.', distance: '2.5 km', phone: '9876543210' },
                  { name: 'Green Agro Hub', distance: '4.1 km', phone: '9876543211' }
                ].map(b => (
                  <div key={b.name} className="bg-white p-5 rounded-3xl shadow-sm border border-stone-200 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-amber-50 rounded-2xl flex items-center justify-center">
                        <UserIcon className="w-6 h-6 text-amber-600" />
                      </div>
                      <div>
                        <h5 className="font-bold">{b.name}</h5>
                        <p className="text-xs text-stone-500 flex items-center gap-1">
                          <MapPin className="w-3 h-3" /> {b.distance} {t('away')}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <a href={`tel:${b.phone}`} className="p-3 bg-emerald-50 text-emerald-600 rounded-xl hover:bg-emerald-100 transition-all">
                        <Phone className="w-5 h-5" />
                      </a>
                      <button className="p-3 bg-stone-50 text-stone-600 rounded-xl hover:bg-stone-100 transition-all">
                        <MessageCircle className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {activeTab === 'profit' && (
            <motion.div 
              key="profit"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-6"
            >
              <SearchBar 
                value={searchQuery}
                onChange={setSearchQuery}
                onVoice={startListening}
                isListening={isListening}
                transcript={transcript}
                interimTranscript={interimTranscript}
                placeholder={t("Search for any crop...")}
                onClear={() => setSearchQuery('')}
              />

              <div className="bg-white rounded-3xl p-8 shadow-sm border border-stone-200 space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-2xl font-bold">{t('Profit & Loss Tracker')}</h3>
                  <TrendingUp className="w-8 h-8 text-emerald-600" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2 space-y-1">
                    <label className="text-xs font-bold text-stone-500 uppercase">{t('Crop Name')}</label>
                    <input 
                      type="text" 
                      value={plInputs.cropName}
                      onChange={(e) => setPlInputs({...plInputs, cropName: e.target.value})}
                      className="w-full px-4 py-3 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                      placeholder="e.g. Rice"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-stone-500 uppercase">{t('Weight (kg)')}</label>
                    <input 
                      type="number" 
                      value={plInputs.weight}
                      onChange={(e) => setPlInputs({...plInputs, weight: Number(e.target.value)})}
                      className="w-full px-4 py-3 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-stone-500 uppercase">{t('Cost Price (₹/kg)')}</label>
                    <input 
                      type="number" 
                      value={plInputs.costPrice}
                      onChange={(e) => setPlInputs({...plInputs, costPrice: Number(e.target.value)})}
                      className="w-full px-4 py-3 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div className="col-span-2 space-y-1">
                    <label className="text-xs font-bold text-stone-500 uppercase">{t('Market Price (₹/kg)')}</label>
                    <input 
                      type="number" 
                      value={plInputs.marketPrice}
                      onChange={(e) => setPlInputs({...plInputs, marketPrice: Number(e.target.value)})}
                      className="w-full px-4 py-3 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
                <button 
                  onClick={handleCalculatePL}
                  className="w-full bg-emerald-600 text-white font-bold py-4 rounded-xl shadow-lg hover:bg-emerald-700 transition-all"
                >
                  {t('Calculate Profit')}
                </button>
              </div>

              {plData.length > 0 && (
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white rounded-3xl p-8 shadow-sm border border-stone-200 space-y-6"
                >
                  <h4 className="text-lg font-bold text-center">{t('Financial Overview')}</h4>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={plData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f1f1" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} />
                        <YAxis axisLine={false} tickLine={false} />
                        <Tooltip 
                          contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                        />
                        <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                          {plData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    {plData.map(d => (
                      <div key={d.name} className="p-3 rounded-2xl bg-stone-50">
                        <p className="text-[10px] font-bold text-stone-500 uppercase">{t(d.name)}</p>
                        <p className="font-bold text-sm">₹{d.value}</p>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}

          {activeTab === 'demand' && (
            <motion.div 
              key="demand"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-6 pb-24"
            >
              <div className="bg-white rounded-3xl p-8 shadow-sm border border-stone-200 space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-2xl font-bold">{t('Crop Demand')}</h3>
                  <TrendingUp className="w-8 h-8 text-emerald-600" />
                </div>
                <p className="text-stone-500">{t('Market demand analysis for the upcoming 3-4 months.')}</p>
                <button 
                  onClick={handleGetDemand}
                  disabled={isProcessing}
                  className="w-full bg-emerald-600 text-white font-bold py-4 rounded-xl shadow-lg hover:bg-emerald-700 transition-all flex items-center justify-center gap-2"
                >
                  {isProcessing ? <Loader2 className="w-5 h-5 animate-spin" /> : t("Analyze Demand")}
                </button>
              </div>

              {demandResult && (
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6"
                >
                  <div className="bg-white rounded-3xl p-8 shadow-sm border border-stone-200 space-y-4">
                    <h4 className="text-lg font-bold text-emerald-700 uppercase text-xs tracking-widest">{t('Top Crops in Demand')}</h4>
                    <div className="space-y-4">
                      {demandResult.topCrops.map((crop, idx) => (
                        <div key={idx} className="p-4 bg-stone-50 rounded-2xl border border-stone-100 space-y-2">
                          <div className="flex justify-between items-center">
                            <h5 className="font-bold text-lg">{crop.name}</h5>
                            <span className={clsx(
                              "px-3 py-1 rounded-full text-xs font-bold uppercase",
                              crop.demandLevel === 'High' ? "bg-emerald-100 text-emerald-700" : 
                              crop.demandLevel === 'Medium' ? "bg-amber-100 text-amber-700" : "bg-stone-100 text-stone-700"
                            )}>
                              {t(crop.demandLevel)}
                            </span>
                          </div>
                          <p className="text-sm text-stone-600">{crop.reason}</p>
                          <div className="flex items-center gap-2 text-xs font-bold">
                            <span className="text-stone-400 uppercase">{t('Price Trend')}:</span>
                            <span className={clsx(
                              crop.priceTrend.toLowerCase().includes('rising') ? "text-emerald-600" : 
                              crop.priceTrend.toLowerCase().includes('falling') ? "text-red-600" : "text-stone-600"
                            )}>
                              {t(crop.priceTrend)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-emerald-600 rounded-3xl p-8 text-white shadow-lg space-y-4">
                    <div className="flex items-center gap-3">
                      <Bell className="w-6 h-6" />
                      <h4 className="text-xl font-bold">{t('Expert Advice')}</h4>
                    </div>
                    <p className="text-emerald-50 leading-relaxed">{demandResult.generalAdvice}</p>
                    <div className="pt-4 border-t border-emerald-500/30">
                      <p className="text-xs font-bold uppercase tracking-widest opacity-70 mb-2">{t('Market Outlook')}</p>
                      <p className="text-sm italic">"{demandResult.marketOutlook}"</p>
                    </div>
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}

          {activeTab === 'disease' && (
            <motion.div 
              key="disease"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-6"
            >
              <SearchBar 
                value={searchQuery}
                onChange={setSearchQuery}
                onVoice={startListening}
                isListening={isListening}
                transcript={transcript}
                interimTranscript={interimTranscript}
                placeholder={t("Search for any crop...")}
                onClear={() => setSearchQuery('')}
              />

              <div className="bg-white rounded-3xl p-8 shadow-sm border border-stone-200 text-center space-y-6">
                <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mx-auto">
                  <Camera className="w-10 h-10 text-red-500" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-2xl font-bold">{t('Disease Detection')}</h3>
                  <p className="text-stone-500">{t('Upload a photo of the affected crop area')}</p>
                </div>
                <label className="block">
                  <span className="sr-only">{t('Choose photo')}</span>
                  <input 
                    type="file" 
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="block w-full text-sm text-stone-500 file:mr-4 file:py-3 file:px-8 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-emerald-600 file:text-white hover:file:bg-emerald-700 transition-all cursor-pointer"
                  />
                </label>
              </div>

              {isProcessing && (
                <div className="flex items-center justify-center p-12">
                  <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
                </div>
              )}

              {diseaseResult && (
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white rounded-3xl p-8 shadow-sm border border-stone-200 space-y-6"
                >
                  <div className="flex items-center gap-3 text-red-600">
                    <Bug className="w-6 h-6" />
                    <h4 className="text-xl font-bold">{diseaseResult.diseaseName}</h4>
                  </div>
                  <div className="space-y-4">
                    <div className="p-4 bg-stone-50 rounded-2xl">
                      <p className="text-xs text-stone-500 font-bold uppercase">{t('Cause')}</p>
                      <p className="text-stone-800">{diseaseResult.cause}</p>
                    </div>
                    <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100">
                      <p className="text-xs text-emerald-700 font-bold uppercase">{t('Treatment')}</p>
                      <p className="text-emerald-800">{diseaseResult.treatment}</p>
                    </div>
                    <div className="space-y-2">
                      <p className="text-sm font-bold">{t('Recommended Pesticides:')}</p>
                      <div className="flex flex-wrap gap-2">
                        {diseaseResult.pesticides.map(p => (
                          <span key={p} className="px-3 py-1 bg-stone-100 text-stone-700 rounded-full text-sm font-medium">{p}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}

        </AnimatePresence>
      </main>

      {/* Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-stone-200 px-6 py-4 flex items-center justify-between z-50">
        {[
          { id: 'home', icon: Sprout, label: t('Home') },
          { id: 'crops', icon: Search, label: t('Advisory') },
          { id: 'demand', icon: TrendingUp, label: t('Demand') },
          { id: 'market', icon: ShoppingBag, label: t('Market') },
          { id: 'profit', icon: TrendingUp, label: t('Profit') },
          { id: 'disease', icon: Bug, label: t('Disease') }
        ].map((tab) => (
          <button 
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)} 
            className={cn("flex flex-col items-center gap-1", activeTab === tab.id ? "text-emerald-600" : "text-stone-400")}
          >
            <tab.icon className="w-6 h-6" />
            <span className="text-[10px] font-bold uppercase tracking-widest">{tab.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
