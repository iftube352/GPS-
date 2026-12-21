export interface TranslationServiceStatus {
  configured: boolean;
  provider: string;
}

export interface TranslationSuggestionResult {
  ok: boolean;
  configured: boolean;
  translatedText: string;
  detectedSource?: string;
  provider?: string;
  message?: string;
}

/**
 * Built-in offline English <-> Urdu dictionary and phonetic transliterator
 * for common Pakistani school names, occupations, religions, tribes, addresses, and teacher remarks.
 * Requires zero external API keys.
 */
const EN_TO_UR_DICTIONARY: Record<string, string> = {
  // Common Names & Titles
  muhammad: 'محمد',
  mohammad: 'محمد',
  ahmad: 'احمد',
  ahmed: 'احمد',
  ali: 'علی',
  hassan: 'حسن',
  hussain: 'حسین',
  usman: 'عثمان',
  umar: 'عمر',
  umer: 'عمر',
  abubakar: 'ابوبکر',
  bilal: 'بلال',
  hamza: 'حمزہ',
  zain: 'زین',
  ayan: 'عیان',
  rayyan: 'ریان',
  huzaifa: 'حذیفہ',
  talha: 'طلحہ',
  anas: 'انس',
  saad: 'سعد',
  fahad: 'فہد',
  shahid: 'شاہد',
  zahid: 'زاہد',
  rashid: 'راشد',
  khalid: 'خالد',
  tariq: 'طارق',
  irfan: 'عرفان',
  imran: 'عمران',
  kamran: 'کامران',
  adnan: 'عدنان',
  farhan: 'فرحان',
  salman: 'سلمان',
  rehman: 'رحمان',
  rahman: 'رحمن',
  abdul: 'عبدال',
  allah: 'اللہ',
  khan: 'خان',
  shah: 'شاہ',
  syed: 'سید',
  gul: 'گل',
  jan: 'جان',
  ullah: 'اللہ',
  din: 'دین',
  wali: 'ولی',
  sher: 'شیر',
  baz: 'باز',
  nawaz: 'نواز',
  ayaz: 'ایاز',
  riaz: 'ریاض',
  fiaz: 'فیاض',
  ijaz: 'اعجاز',
  sajjad: 'سجاد',
  amjad: 'امجد',
  aslam: 'اسلم',
  akram: 'اکرم',
  afzal: 'افضل',
  arshad: 'ارشاد',
  ashraf: 'اشرف',
  akbar: 'اکبر',
  asghar: 'اصغر',
  anwar: 'انور',
  azar: 'اظہر',
  mazhar: 'مظہر',
  qasim: 'قاسم',
  hashim: 'ہاشم',
  asim: 'عاصم',
  atir: 'عاطر',
  yasir: 'یاسر',
  nasir: 'ناصر',
  tahir: 'طاہر',
  zahir: 'ظاہر',
  sabir: 'صابر',
  shakir: 'شاکر',
  zakir: 'ذاکر',
  jamil: 'جمیل',
  shakeel: 'شکیل',
  adeel: 'عدیل',
  aqeel: 'عقیل',
  nabeel: 'نبیل',
  sohail: 'سہیل',
  zubair: 'زبیر',
  uzair: 'عزیر',
  umair: 'عمیر',
  junaid: 'جنید',
  ubaid: 'عبید',
  waqas: 'وقاص',
  waqar: 'وقار',
  abrar: 'ابرار',
  israr: 'اسرار',
  iftikhar: 'افتخار',
  mukhtar: 'مختار',
  sardar: 'سردار',
  sadaqat: 'صداقت',
  liaqat: 'لیاقت',
  shafqat: 'شفقت',
  barkat: 'برکت',
  hidayat: 'ہدایت',
  inayat: 'عنایت',
  kifayat: 'کفایت',
  mubashir: 'مبشر',
  mudassir: 'مدثر',
  muzammil: 'مزمل',
  fatima: 'فاطمہ',
  ayesha: 'عائشہ',
  aisha: 'عائشہ',
  zainab: 'زینب',
  maryam: 'مریم',
  khadija: 'خدیجہ',
  amina: 'آمنہ',
  amna: 'آمنہ',
  hafsa: 'حفصہ',
  sara: 'سارہ',
  hira: 'حرا',
  iqra: 'اقراء',
  bushra: 'بشریٰ',
  uzma: 'عظمیٰ',
  asma: 'اسماء',
  salma: 'سلمیٰ',
  bibi: 'بی بی',

  // Religions, Nations & Tribes
  islam: 'اسلام',
  muslim: 'مسلمان',
  christian: 'عیسائی',
  pakistani: 'پاکستانی',
  pashtun: 'پشتون',
  pathan: 'پٹھان',
  afridi: 'آفریدی',
  khattak: 'خٹک',
  bangash: 'بنگش',
  orakzai: 'اورکزئی',
  shinwari: 'شنواری',
  yousafzai: 'یوسفزئی',
  marwat: 'مروت',
  wazir: 'وزیر',
  mahsud: 'محسود',
  awan: 'اعوان',
  qureshi: 'قریشی',
  siddiqui: 'صدیقی',
  farooqi: 'فاروقی',
  ansari: 'انصاری',
  abbasi: 'عباسی',

  // Occupations
  farmer: 'زمیندار / کسان',
  agriculture: 'زراعت',
  laborer: 'مزدور',
  labour: 'مزدور',
  daily: 'دیہاڑی دار',
  wage: 'مزدور',
  driver: 'ڈرائیور',
  teacher: 'استاد / معلم',
  shopkeeper: 'دکاندار',
  business: 'کاروبار',
  businessman: 'تاجر / کاروبار',
  merchant: 'تاجر',
  trader: 'تاجر',
  government: 'سرکاری ملازم',
  servant: 'ملازم',
  employee: 'ملازم',
  soldier: 'فوجی',
  army: 'پاک فوج',
  police: 'پولیس ملازم',
  clerk: 'کلرک',
  mechanic: 'مکینک',
  electrician: 'الیکٹریشن',
  carpenter: 'بڑھئی',
  mason: 'مستری',
  tailor: 'درزی',
  doctor: 'ڈاکٹر',
  engineer: 'انجینئر',
  overseas: 'بیرون ملک ملازمت',
  abroad: 'بیرون ملک',
  retired: 'ریٹائرڈ',

  // Locations & Address terms
  chambai: 'چمبئی',
  kohat: 'کوہاٹ',
  peshawar: 'پشاور',
  hangu: 'ہنگو',
  karak: 'کرک',
  bannu: 'بنوں',
  village: 'گاؤں',
  mohallah: 'محلہ',
  mohalla: 'محلہ',
  street: 'گلی',
  road: 'روڈ',
  tehsil: 'تحصیل',
  district: 'ضلع',
  post: 'ڈاکخانہ',
  office: 'دفتر',
  near: 'نزد',
  mosque: 'مسجد',
  masjid: 'مسجد',
  school: 'سکول',
  house: 'مکان',
  no: 'نمبر',
  khyber: 'خیبر',
  pakhtunkhwa: 'پختونخوا',

  // Languages & Remarks
  pashto: 'پشتو',
  urdu: 'اردو',
  hindko: 'ہندکو',
  english: 'انگریزی',
  punjabi: 'پنجابی',
  good: 'اچھا',
  very: 'بہت',
  excellent: 'شاندار / بہترین',
  hardworking: 'محنتی',
  student: 'طالب علم',
  intelligent: 'ذہین',
  regular: 'باقاعدہ',
  punctual: 'وقت کا پابند',
  polite: 'بااخلاق',
  needs: 'ضرورت ہے',
  improvement: 'بہتری',
  attention: 'توجہ',
};

const UR_TO_EN_DICTIONARY: Record<string, string> = Object.entries(EN_TO_UR_DICTIONARY).reduce(
  (acc, [en, ur]) => {
    const cleanUr = ur.split('/')[0].trim();
    if (!acc[cleanUr]) {
      acc[cleanUr] = en.charAt(0).toUpperCase() + en.slice(1);
    }
    if (!acc[ur]) {
      acc[ur] = en.charAt(0).toUpperCase() + en.slice(1);
    }
    return acc;
  },
  {} as Record<string, string>
);

function localTranslateOrTransliterate(
  text: string,
  source: 'en' | 'ur' | 'auto',
  target: 'en' | 'ur' | 'roman_ur'
): string {
  const clean = text.trim();
  if (!clean) return '';

  if (target === 'roman_ur') {
    // Convert Urdu words to Roman Urdu using dictionary or return clean text
    const tokens = clean.split(/\s+/);
    const converted = tokens.map((tok) => UR_TO_EN_DICTIONARY[tok] || tok);
    return converted.join(' ');
  }

  if (target === 'ur') {
    const fullLower = clean.toLowerCase();
    if (EN_TO_UR_DICTIONARY[fullLower]) {
      return EN_TO_UR_DICTIONARY[fullLower];
    }
    const tokens = clean.split(/(\s+|[,./-]+)/);
    const translatedTokens = tokens.map((token) => {
      const lower = token.toLowerCase().trim();
      if (!lower) return token;
      if (EN_TO_UR_DICTIONARY[lower]) {
        return EN_TO_UR_DICTIONARY[lower];
      }
      return token;
    });
    return translatedTokens.join('');
  }

  // target === 'en'
  if (UR_TO_EN_DICTIONARY[clean]) {
    return UR_TO_EN_DICTIONARY[clean];
  }
  const tokens = clean.split(/\s+/);
  const translated = tokens.map((tok) => UR_TO_EN_DICTIONARY[tok] || tok);
  return translated.join(' ');
}

/**
 * Key-free Bilingual Translation & Transliteration Assistant.
 * Never requires any external API key to run. Uses built-in school dictionary
 * with an optional key-free public fallback and returns editable suggestions only.
 */
export const TranslationService = {
  async checkStatus(): Promise<TranslationServiceStatus> {
    return {
      configured: true,
      provider: 'Built-in Bilingual Dictionary & Free Translation Helper (No API Key Required)',
    };
  },

  async suggestTranslation(params: {
    text: string;
    source: 'en' | 'ur' | 'auto';
    target: 'en' | 'ur' | 'roman_ur';
  }): Promise<TranslationSuggestionResult> {
    const cleanText = String(params.text || '').trim();
    if (!cleanText) {
      return {
        ok: false,
        configured: true,
        translatedText: '',
        message: 'Enter text first to generate a translation suggestion.',
      };
    }

    // 1. Try local built-in school dictionary first
    const localCandidate = localTranslateOrTransliterate(cleanText, params.source, params.target);

    // 2. If translating longer phrases/remarks, also check key-free server endpoint
    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: cleanText,
          source: params.source,
          target: params.target,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok && data.translatedText) {
        return {
          ok: true,
          configured: true,
          translatedText: String(data.translatedText),
          detectedSource: data.detectedSource,
          provider: data.provider || 'Built-in Free Bilingual Helper',
        };
      }
    } catch {
      // Offline / local fallback below
    }

    return {
      ok: true,
      configured: true,
      translatedText: localCandidate || cleanText,
      provider: 'Built-in Offline School Dictionary',
      message:
        'Suggestion generated using the built-in school dictionary. You can review or edit it freely before applying.',
    };
  },
};
