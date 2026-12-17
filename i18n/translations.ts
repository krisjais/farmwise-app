import type { LocaleCode } from "@/types/api";

export const TRANSLATIONS: Record<
  LocaleCode,
  {
    appName: string;
    tabs: { home: string; myFarm: string; moti: string; equipment: string; profile: string };
    onboarding: {
      skip: string;
      next: string;
      getStarted: string;
      chooseLanguage: string;
      slides: Array<{ title: string; subtitle: string }>;
    };
    auth: {
      signIn: string;
      signUp: string;
      demoMode: string;
      phoneOrEmail: string;
      password: string;
      fullName: string;
      logout: string;
    };
    home: {
      whatNext: string;
      weather: string;
      soilStatus: string;
      cropFit: string;
      budget: string;
      nearbyEquip: string;
      offlineNotice: string;
      noFarmPrompt: string;
    };
    soil: {
      title: string;
      regionalEstimate: string;
      labReport: string;
      scanCard: string;
      understandWithMoti: string;
    };
    moti: {
      title: string;
      placeholder: string;
      speak: string;
      listening: string;
      ruleBasedNote: string;
    };
  }
> = {
  "en-IN": {
    appName: "FarmWise",
    tabs: { home: "Home", myFarm: "My Farm", moti: "MOTI AI", equipment: "Equipment", profile: "Profile" },
    onboarding: {
      skip: "Skip",
      next: "Next",
      getStarted: "Get Started",
      chooseLanguage: "Choose your preferred language",
      slides: [
        {
          title: "Understand Your Soil",
          subtitle: "Keep 250 m regional map estimates clearly separate from your Soil Health Card lab measurements.",
        },
        {
          title: "Choose the Right Crop",
          subtitle: "Compare Kharif & Rabi crops against water reliability, drainage, and regional university rules.",
        },
        {
          title: "Plan a Better Harvest",
          subtitle: "Track actual vs. projected expenses, calculate break-even prices, and book nearby equipment.",
        },
      ],
    },
    auth: {
      signIn: "Sign In",
      signUp: "Create Account",
      demoMode: "Try Meera's Demo Farm",
      phoneOrEmail: "Phone number or email",
      password: "Password",
      fullName: "Full name",
      logout: "Sign Out",
    },
    home: {
      whatNext: "What should I do next for my farm?",
      weather: "Local Weather",
      soilStatus: "Soil Report Status",
      cropFit: "Crop Suitability",
      budget: "Season Budget",
      nearbyEquip: "Nearby Equipment",
      offlineNotice: "Offline / cached snapshot shown",
      noFarmPrompt: "Add your farm in My Farm to unlock personalized soil, weather, and crop guidance.",
    },
    soil: {
      title: "Soil Health Intelligence",
      regionalEstimate: "Regional 250 m Map Estimate",
      labReport: "Soil Health Card Lab Report",
      scanCard: "Scan or Upload Soil Health Card",
      understandWithMoti: "Understand Your Soil Report with MOTI",
    },
    moti: {
      title: "MOTI Agricultural Assistant",
      placeholder: "Ask about rain, soil pH, crops, pumps, or budget...",
      speak: "Tap mic or type",
      listening: "Listening...",
      ruleBasedNote: "Grounded in FarmWise rules & your active farm data",
    },
  },
  "hi-IN": {
    appName: "FarmWise",
    tabs: { home: "होम", myFarm: "मेरा खेत", moti: "MOTI AI", equipment: "उपकरण", profile: "प्रोफ़ाइल" },
    onboarding: {
      skip: "छोड़ें",
      next: "आगे",
      getStarted: "शुरू करें",
      chooseLanguage: "अपनी भाषा चुनें",
      slides: [
        {
          title: "अपनी मिट्टी को समझें",
          subtitle: "250 मीटर क्षेत्रीय अनुमान और आपकी मृदा स्वास्थ्य कार्ड लैब जांच को अलग-अलग स्पष्ट देखें।",
        },
        {
          title: "सही फसल चुनें",
          subtitle: "पानी की उपलब्धता, जल निकासी और कृषि विश्वविद्यालय के नियमों के आधार पर फसलों की तुलना करें।",
        },
        {
          title: "बेहतर फसल की योजना बनाएं",
          subtitle: "वास्तविक और अनुमानित खर्च, ब्रेक-ईवन मूल्य और पास के किराए के उपकरण एक साथ देखें।",
        },
      ],
    },
    auth: {
      signIn: "साइन इन करें",
      signUp: "नया खाता बनाएं",
      demoMode: "मीरा का डेमो खेत देखें",
      phoneOrEmail: "फ़ोन नंबर या ईमेल",
      password: "पासवर्ड",
      fullName: "पूरा नाम",
      logout: "लॉग आउट",
    },
    home: {
      whatNext: "मुझे अपने खेत के लिए आगे क्या करना चाहिए?",
      weather: "स्थानीय मौसम",
      soilStatus: "मिट्टी रिपोर्ट स्थिति",
      cropFit: "फसल उपयुक्तता",
      budget: "सीज़न बजट",
      nearbyEquip: "पास के उपकरण",
      offlineNotice: "ऑफ़लाइन / सहेजा गया डेटा दिखाया जा रहा है",
      noFarmPrompt: "व्यक्तिगत मिट्टी, मौसम और फसल सलाह के लिए 'मेरा खेत' में अपना खेत जोड़ें।",
    },
    soil: {
      title: "मृदा स्वास्थ्य जानकारी",
      regionalEstimate: "क्षेत्रीय 250 मी. नक्शा अनुमान",
      labReport: "मृदा स्वास्थ्य कार्ड लैब रिपोर्ट",
      scanCard: "मृदा स्वास्थ्य कार्ड स्कैन या अपलोड करें",
      understandWithMoti: "MOTI के साथ अपनी मिट्टी रिपोर्ट समझें",
    },
    moti: {
      title: "MOTI कृषि सहायक",
      placeholder: "बारिश, मिट्टी pH, फसल, पंप या बजट के बारे में पूछें...",
      speak: "माइक दबाएं या लिखें",
      listening: "सुन रहे हैं...",
      ruleBasedNote: "आपके सक्रिय खेत के डेटा और कृषि नियमों पर आधारित",
    },
  },
  "mr-IN": {
    appName: "FarmWise",
    tabs: { home: "होम", myFarm: "माझे शेत", moti: "MOTI AI", equipment: "अवजारे", profile: "प्रोफाइल" },
    onboarding: {
      skip: "वगळा",
      next: "पुढे",
      getStarted: "सुरू करा",
      chooseLanguage: "तुमची भाषा निवडा",
      slides: [
        {
          title: "तुमची माती समजून घ्या",
          subtitle: "२५० मीटर प्रादेशिक अंदाज आणि तुमच्या मृदा आरोग्य पत्रिकेतील प्रयोगशाळा तपासणी वेगळी पहा.",
        },
        {
          title: "योग्य पीक निवडा",
          subtitle: "पाण्याची शाश्वती, निचरा आणि कृषी विद्यापीठाच्या नियमांनुसार पिकांची तुलना करा.",
        },
        {
          title: "चांगल्या पिकाचे नियोजन करा",
          subtitle: "प्रत्यक्ष व अंदाजित खर्च, ब्रेक-इव्हन दर आणि जवळची भाड्याची अवजारे पहा.",
        },
      ],
    },
    auth: {
      signIn: "साइन इन करा",
      signUp: "नवीन खाते तयार करा",
      demoMode: "मीराचे डेमो शेत पहा",
      phoneOrEmail: "मोबाईल नंबर किंवा ईमेल",
      password: "पासवर्ड",
      fullName: "पूर्ण नाव",
      logout: "बाहेर पडा",
    },
    home: {
      whatNext: "माझ्या शेतासाठी पुढे काय करावे?",
      weather: "स्थानिक हवामान",
      soilStatus: "माती अहवाल स्थिती",
      cropFit: "पीक अनुकूलता",
      budget: "हंगाम बजेट",
      nearbyEquip: "जवळची अवजारे",
      offlineNotice: "ऑफलाइन / जतन केलेली माहिती दाखवली आहे",
      noFarmPrompt: "वैयक्तिक माती, हवामान आणि पीक सल्ल्यासाठी 'माझे शेत' मध्ये शेत जोडा.",
    },
    soil: {
      title: "माती आरोग्य माहिती",
      regionalEstimate: "प्रादेशिक २५० मी. नकाशा अंदाज",
      labReport: "मृदा आरोग्य पत्रिका प्रयोगशाळा अहवाल",
      scanCard: "मृदा आरोग्य पत्रिका स्कॅन किंवा अपलोड करा",
      understandWithMoti: "MOTI सह तुमचा माती अहवाल समजून घ्या",
    },
    moti: {
      title: "MOTI कृषी सहाय्यक",
      placeholder: "पाऊस, मातीचा सामू, पीक, पंप किंवा बजेटबद्दल विचारा...",
      speak: "माइक दाबा किंवा टाइप करा",
      listening: "ऐकत आहे...",
      ruleBasedNote: "तुमच्या सक्रिय शेताच्या माहितीवर आणि नियमांवर आधारित",
    },
  },
};
