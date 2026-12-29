import { Language } from '../types';

export interface Translations {
  appName: string;
  sponsorLine: string;
  tabs: {
    home: string;
    recipes: string;
    community: string;
    jobs: string;
    tools: string;
  };
  home: {
    searchPlaceholder: string;
    allSections: string;
    baristaOfWeek: string;
    currentContest: string;
    upcomingEvents: string;
    settings: string;
    languageLabel: string;
    demoModeLabel: string;
    privacyPolicy: string;
    blockedUsers: string;
    guestWelcome: string;
    signUpNow: string;
    points: string;
    level: string;
    viewAll: string;
  };
  sections: {
    roasteries: string;
    market: string;
    cafes: string;
    suppliers: string;
    consultations: string;
    events: string;
    contests: string;
    lessons: string;
    leaderboard: string;
    premium: string;
    passport: string;
    journal: string;
    glossary: string;
    templates: string;
    invite: string;
    admin: string;
  };
  common: {
    back: string;
    save: string;
    cancel: string;
    delete: string;
    edit: string;
    report: string;
    block: string;
    close: string;
    submit: string;
    loading: string;
    empty: string;
    officialSponsor: string;
    verified: string;
    premium: string;
    guestMode: string;
    memberMode: string;
    adminMode: string;
    notifications: string;
    profile: string;
    cloudAccount: string;
    googleSignIn: string;
    signOut: string;
  };
  toolsTabs: {
    ratio: string;
    cost: string;
    timer: string;
    dialin: string;
    water: string;
    mybeans: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  ar: {
    appName: 'مجتمع القهوة العراقي',
    sponsorLine: 'برعاية محمصة طن بن – البصرة',
    tabs: {
      home: 'الرئيسية',
      recipes: 'الوصفات',
      community: 'المجتمع',
      jobs: 'الوظائف',
      tools: 'الأدوات',
    },
    home: {
      searchPlaceholder: 'ابحث عن محصول، وصفة، كافيه أو عضو...',
      allSections: 'كل الأقسام',
      baristaOfWeek: 'باريستا الأسبوع',
      currentContest: 'المسابقة الحالية',
      upcomingEvents: 'الفعاليات القادمة',
      settings: 'الإعدادات والحساب',
      languageLabel: 'اللغة',
      demoModeLabel: 'وضع التجربة',
      privacyPolicy: 'سياسة الخصوصية',
      blockedUsers: 'المستخدمون المحظورون',
      guestWelcome: 'أهلاً بك في مجتمع القهوة العراقي',
      signUpNow: 'سجّل عضويتك مجاناً',
      points: 'نقطة',
      level: 'المستوى',
      viewAll: 'عرض الكل',
    },
    sections: {
      roasteries: 'المحامص العراقية',
      market: 'المستعمل',
      cafes: 'الكافيهات',
      suppliers: 'مجهزين القهوة',
      consultations: 'استشارات فتح كافيه',
      events: 'الفعاليات',
      contests: 'المسابقات',
      lessons: 'الدروس',
      leaderboard: 'المتصدرون',
      premium: 'العضوية المميزة',
      passport: 'جواز القهوة',
      journal: 'دفتر التذوق',
      glossary: 'قاموس القهوة',
      templates: 'قوالب جاهزة',
      invite: 'دعوة الأصدقاء',
      admin: 'لوحة الإدارة',
    },
    common: {
      back: 'رجوع',
      save: 'حفظ',
      cancel: 'إلغاء',
      delete: 'حذف',
      edit: 'تعديل',
      report: 'إبلاغ',
      block: 'حظر المستخدم',
      close: 'إغلاق',
      submit: 'إرسال',
      loading: 'جارٍ التحميل...',
      empty: 'لا توجد عناصر حالياً',
      officialSponsor: 'الراعي الرسمي',
      verified: 'موثّق',
      premium: 'عضو مميز',
      guestMode: 'تصفح كزائر',
      memberMode: 'دخول كمستخدم',
      adminMode: 'دخول كإدارة',
      notifications: 'الإشعارات',
      profile: 'الملف الشخصي',
      cloudAccount: 'المزامنة السحابية (Google)',
      googleSignIn: 'تسجيل الدخول بحساب Google',
      signOut: 'تسجيل الخروج',
    },
    toolsTabs: {
      ratio: 'النسب والتايمر',
      cost: 'كلفة الكوب',
      timer: 'تايمر',
      dialin: 'المعايرة',
      water: 'الماي',
      mybeans: 'محاصيلي',
    },
  },
  ku: {
    appName: 'کۆمەڵگای قاوەی عێراقی',
    sponsorLine: 'بە سپۆنسەری محمصة طن بن – بەسرە',
    tabs: {
      home: 'سەرەکی',
      recipes: 'ڕێچکەکان',
      community: 'کۆمەڵگا',
      jobs: 'کارەکان',
      tools: 'ئامرازەکان',
    },
    home: {
      searchPlaceholder: 'گەڕان بۆ قاوە، ڕێچکە، ئەندام، کافێ، کار...',
      allSections: 'هەموو بەشەکان',
      baristaOfWeek: 'باریستای هەفتە',
      currentContest: 'پێشبڕکێی ئێستا',
      upcomingEvents: 'بۆنە داهاتووەکان',
      settings: 'ڕێکخستنەکان',
      languageLabel: 'زمان',
      demoModeLabel: 'دۆخی تاقیکردنەوە',
      privacyPolicy: 'سیاسەتی تایبەتمەندی',
      blockedUsers: 'بەکارهێنەرە بلۆککراوەکان',
      guestWelcome: 'بەخێربێیت بۆ کۆمەڵگای قاوەی عێراقی',
      signUpNow: 'تۆمارکردنی ئەندامێتی',
      points: 'خاڵ',
      level: 'ئاست',
      viewAll: 'بینینی هەمووی',
    },
    sections: {
      roasteries: 'برژاندنگەکان',
      market: 'بەکارهاتوو',
      cafes: 'کافێکان',
      suppliers: 'دابینکەران',
      consultations: 'ڕاوێژکاری کافێ',
      events: 'بۆنەکان',
      contests: 'پێشبڕکێکان',
      lessons: 'وانەکان',
      leaderboard: 'پێشەنگەکان',
      premium: 'ئەندامێتی تایبەت',
      passport: 'پاسپۆرتی قاوە',
      journal: 'دەفتەری تامکردن',
      glossary: 'فەرهەنگی قاوە',
      templates: 'قاڵبە ئامادەکان',
      invite: 'بانگهێشتی هاوڕێیان',
      admin: 'پانێڵی بەڕێوەبەر',
    },
    common: {
      back: 'گەڕانەوە',
      save: 'پاشەکەوتکردن',
      cancel: 'هەڵوەشاندنەوە',
      delete: 'سڕینەوە',
      edit: 'دەستکاری',
      report: 'سکاڵا',
      block: 'بلۆککردن',
      close: 'داخستن',
      submit: 'ناردن',
      loading: 'چاوەڕوانبە...',
      empty: 'هیچ شتێک نەدۆزرایەوە',
      officialSponsor: 'سپۆنسەری فەرمی',
      verified: 'پشتڕاستکراوە',
      premium: 'تایبەت',
      guestMode: 'وەک میوان',
      memberMode: 'وەک ئەندام',
      adminMode: 'وەک بەڕێوەبەر',
      notifications: 'ئاگادارکردنەوەکان',
      profile: 'پڕۆفایل',
      cloudAccount: 'هەژماری هەور (Google)',
      googleSignIn: 'چوونەژوورەوە بە Google',
      signOut: 'چوونەدەرەوە',
    },
    toolsTabs: {
      ratio: 'ڕێژە و کاتژمێر',
      cost: 'تێچووی کوپ',
      timer: 'کاتژمێر',
      dialin: 'عەیارکردن',
      water: 'ئاو',
      mybeans: 'قاوەکانم',
    },
  },
  en: {
    appName: 'Iraqi Coffee Community',
    sponsorLine: 'Sponsored by TonBon Roastery – Basra',
    tabs: {
      home: 'Home',
      recipes: 'Recipes',
      community: 'Community',
      jobs: 'Jobs',
      tools: 'Tools',
    },
    home: {
      searchPlaceholder: 'Search crops, recipes, members, cafes, jobs, glossary...',
      allSections: 'All Sections',
      baristaOfWeek: 'Barista of the Week',
      currentContest: 'Active Contest',
      upcomingEvents: 'Upcoming Events',
      settings: 'Settings & Account',
      languageLabel: 'Language',
      demoModeLabel: 'Demo Mode',
      privacyPolicy: 'Privacy Policy',
      blockedUsers: 'Blocked Users',
      guestWelcome: 'Welcome to Iraqi Coffee Community',
      signUpNow: 'Join Free Now',
      points: 'pts',
      level: 'Level',
      viewAll: 'View All',
    },
    sections: {
      roasteries: 'Iraqi Roasteries',
      market: 'Used Market',
      cafes: 'Cafes',
      suppliers: 'Suppliers',
      consultations: 'Cafe Consulting',
      events: 'Events',
      contests: 'Contests',
      lessons: 'Lessons',
      leaderboard: 'Leaderboard',
      premium: 'Premium',
      passport: 'Coffee Passport',
      journal: 'Tasting Journal',
      glossary: 'Coffee Glossary',
      templates: 'Templates',
      invite: 'Invite Friends',
      admin: 'Admin Dashboard',
    },
    common: {
      back: 'Back',
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      edit: 'Edit',
      report: 'Report',
      block: 'Block User',
      close: 'Close',
      submit: 'Submit',
      loading: 'Loading...',
      empty: 'Nothing here yet',
      officialSponsor: 'Official Sponsor',
      verified: 'Verified',
      premium: 'Premium',
      guestMode: 'Visitor',
      memberMode: 'Member Mode',
      adminMode: 'Admin Mode',
      notifications: 'Notifications',
      profile: 'Profile',
      cloudAccount: 'Cloud Sync (Google)',
      googleSignIn: 'Sign in with Google',
      signOut: 'Sign Out',
    },
    toolsTabs: {
      ratio: 'Brew & Timer',
      cost: 'Cup Cost',
      timer: 'Timer',
      dialin: 'Dial-In',
      water: 'Water',
      mybeans: 'My Beans',
    },
  },
};

export function isRtlLanguage(lang: Language): boolean {
  return lang === 'ar' || lang === 'ku';
}
