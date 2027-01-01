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
    sectionsCount: string;
    baristaOfWeek: string;
    currentContest: string;
    upcomingEvents: string;
    noUpcomingEvents: string;
    settings: string;
    languageLabel: string;
    privacyPolicy: string;
    blockedUsers: string;
    guestWelcome: string;
    guestDescription: string;
    signUpNow: string;
    points: string;
    level: string;
    viewAll: string;
    memberCard: string;
    tonbonCrops: string;
    welcomePrefix: string;
    participateOrVote: string;
    entriesLabel: string;
    noSearchResults: string;
    clearSearch: string;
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
    retry: string;
    loading: string;
    empty: string;
    officialSponsor: string;
    verified: string;
    premium: string;
    guestMode: string;
    notifications: string;
    profile: string;
    cloudAccount: string;
    googleSignIn: string;
    phoneSignIn: string;
    signOut: string;
    comingSoon: string;
    closed: string;
    open: string;
  };
  auth: {
    joinTitle: string;
    completeProfileTitle: string;
    subtitle: string;
    googleButton: string;
    googleConnecting: string;
    orPhone: string;
    phoneLabel: string;
    sendSmsCode: string;
    sendingSms: string;
    smsCodeLabel: string;
    verifySmsButton: string;
    verifying: string;
    changePhone: string;
    smsSentNotice: string;
    fullNameLabel: string;
    privatePhoneLabel: string;
    categoryLabel: string;
    governorateLabel: string;
    workplaceLabel: string;
    consentLabel: string;
    saveProfileButton: string;
    savingProfile: string;
    signedInAs: string;
  };
  guestGate: {
    titlePrefix: string;
    titleSuffix: string;
    description: string;
    actionButton: string;
  };
  premium: {
    comingSoonTitle: string;
    comingSoonDesc: string;
    annualTitle: string;
    paymentMethodsTitle: string;
  };
  events: {
    emptyTitle: string;
    emptyDesc: string;
    attendeesLabel: string;
    locationLabel: string;
    rsvpConfirmed: string;
    rsvpButton: string;
    freeLabel: string;
    priceLabel: string;
    fullBadge: string;
    seatsLabel: string;
    registrationLink: string;
    openMapDirections: string;
  };
  contests: {
    emptyTitle: string;
    emptyDesc: string;
    startDateLabel: string;
    deadlineLabel: string;
    upcomingBadge: string;
    closedBadge: string;
    votingClosedNotice: string;
    notStartedNotice: string;
    prizeLabel: string;
    rulesTitle: string;
    submitEntry: string;
    closeForm: string;
    entriesTitle: string;
    noEntriesYet: string;
  };
  lessons: {
    title: string;
    subtitle: string;
    emptyTitle: string;
    emptyDesc: string;
    minutesUnit: string;
    instructorLabel: string;
    watchVideo: string;
    watchOnYoutube: string;
    watchOnInstagram: string;
    allLevels: string;
  };
  map: {
    nearestCafe: string;
    nearestSupplier: string;
    directionsGoogle: string;
    directionsShort: string;
    openPage: string;
    registeredCafesCount: string;
    registeredSuppliersCount: string;
    nearestCafesHeading: string;
    nearestSuppliersHeading: string;
    distanceAway: string;
    myLocation: string;
    selectedCoords: string;
    geoUnsupported: string;
    geoDenied: string;
  };
  toolsTabs: {
    ratio: string;
    cost: string;
    timer: string;
    dialin: string;
    water: string;
    mybeans: string;
  };
  cafeRatings: {
    sectionTitle: string;
    rateThisCafe: string;
    updateMyRating: string;
    deleteMyRating: string;
    coffeeAxis: string;
    serviceAxis: string;
    placeAxis: string;
    overallAvg: string;
    ratersCount: string;
    experiencePlaceholder: string;
    experienceLabel: string;
    selectAllAxesError: string;
    ownerCannotRate: string;
    sortNewest: string;
    sortHighest: string;
    sortLowest: string;
    showMore: string;
    noExperiencesYet: string;
    ownerReplyLabel: string;
    ownerReplyButton: string;
    ownerReplyPlaceholder: string;
    ownerReplyOnceNote: string;
    reportExperience: string;
    hideExperience: string;
    unhideExperience: string;
    hiddenBadge: string;
    saveRatingButton: string;
    memberFallback: string;
    charCountSuffix: string;
  };
  cafeOffers: {
    sectionTitle: string;
    sectionSubtitle: string;
    allGovernorates: string;
    noOffersYet: string;
    validUntilLabel: string;
    expiredBadge: string;
    renewButton: string;
    renewDateLabel: string;
    saveRenew: string;
    openCafe: string;
    guestCta: string;
    showMyCard: string;
    maxActiveLimit: string;
    validUntilRequired: string;
    onlyApprovedNote: string;
    cardModalTitle: string;
    cardModalHint: string;
  };
  top10: {
    sectionTitle: string;
    tabIraq: string;
    tabByGovernorate: string;
    emptyGovernorate: string;
    footerNote: string;
    ratingsUnit: string;
    selectGovernorate: string;
  };
  notFound: {
    title: string;
    description: string;
    backHome: string;
  };
  notices: {
    publicPhoneNotice: string;
    customGrinderOption: string;
    customGrinderPlaceholder: string;
    customGrinderLabel: string;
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
      sectionsCount: 'قسماً',
      baristaOfWeek: 'باريستا الأسبوع',
      currentContest: 'المسابقة الحالية',
      upcomingEvents: 'الفعاليات القادمة',
      noUpcomingEvents: 'لا توجد فعاليات قادمة حالياً.',
      settings: 'الإعدادات والحساب',
      languageLabel: 'اللغة',
      privacyPolicy: 'سياسة الخصوصية',
      blockedUsers: 'المستخدمون المحظورون',
      guestWelcome: 'أهلاً بك في مجتمع القهوة العراقي',
      guestDescription:
        'تصفح محاصيل المحامص العراقية والوصفات مجاناً، أو سجّل بحسابك لتحصل على بطاقة عضوية IQC والمشاركة في المجتمع.',
      signUpNow: 'تسجيل الدخول / إنشاء عضوية',
      points: 'نقطة',
      level: 'المستوى',
      viewAll: 'عرض الكل',
      memberCard: 'بطاقة العضوية الرقمية',
      tonbonCrops: 'محامص العراق',
      welcomePrefix: 'هلا',
      participateOrVote: 'شارك أو صوّت الآن',
      entriesLabel: 'مشاركات',
      noSearchResults: 'لا توجد نتائج مطابقة لـ',
      clearSearch: 'مسح البحث',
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
      retry: 'إعادة المحاولة',
      loading: 'جارٍ التحميل...',
      empty: 'لا توجد عناصر حالياً',
      officialSponsor: 'الراعي الرسمي',
      verified: 'موثّق',
      premium: 'عضو مميز',
      guestMode: 'زائر',
      notifications: 'الإشعارات',
      profile: 'الملف الشخصي',
      cloudAccount: 'حسابك السحابي',
      googleSignIn: 'تسجيل الدخول بحساب Google',
      phoneSignIn: 'الدخول برقم الهاتف العراقي',
      signOut: 'تسجيل الخروج',
      comingSoon: 'قريباً',
      closed: 'مغلقة',
      open: 'مفتوحة',
    },
    auth: {
      joinTitle: 'تسجيل الدخول إلى مجتمع القهوة',
      completeProfileTitle: 'إكمال ملف العضوية الرقمية',
      subtitle: 'احصل على بطاقة عضويتك الرقمية IQC مجاناً',
      googleButton: 'المتابعة بحساب Google',
      googleConnecting: 'جارٍ الاتصال بـ Google...',
      orPhone: 'أو التحقق عبر رسالة SMS',
      phoneLabel: 'رقم الهاتف العراقي (07XXXXXXXXX)',
      sendSmsCode: 'إرسال رمز التحقق عبر SMS',
      sendingSms: 'جارٍ إرسال الرسالة...',
      smsCodeLabel: 'أدخل رمز التحقق (6 أرقام)',
      verifySmsButton: 'تأكيد الرمز',
      verifying: 'جارٍ التحقق...',
      changePhone: 'تعديل الرقم',
      smsSentNotice: 'أرسلنا رمز تحقق حقيقي عبر رسالة SMS إلى الرقم',
      fullNameLabel: 'الاسم الكامل *',
      privatePhoneLabel: 'رقم الهاتف العراقي (سري – للإدارة فقط) *',
      categoryLabel: 'الفئة *',
      governorateLabel: 'المحافظة *',
      workplaceLabel: 'مكان العمل (كافيه أو محمصة – اختياري)',
      consentLabel:
        'أوافق اختيارياً أن تتواصل معي إدارة المجتمع ومحمصة طن بن على هذا الرقم للعروض والفعاليات. (اختياري – رقمك يبقى سرياً ولا يظهر للأعضاء).',
      saveProfileButton: 'حفظ العضوية وإصدار البطاقة',
      savingProfile: 'جارٍ الحفظ في السحابة...',
      signedInAs: 'تم التحقق من حسابك:',
    },
    guestGate: {
      titlePrefix: 'قسم «',
      titleSuffix: '» مخصص لأعضاء المجتمع',
      description:
        'يمكن للزوار تصفح المحامص والمحاصيل والوصفات والكافيهات والمجهّزين وسوق المستعمل والدروس والفعاليات والمسابقات وقاموس القهوة والأدوات، بينما تبقى ملفات الأعضاء والمنشورات والوظائف والنشر والتقييم مخصصة للأعضاء المسجلين فقط.',
      actionButton: 'تسجيل الدخول / إنشاء عضوية مجانية',
    },
    premium: {
      comingSoonTitle: 'العضوية المميزة ستُفعّل قريباً',
      comingSoonDesc:
        'نعمل حالياً على اعتماد حساب الدفع الرسمي لإطلاق باقة العضوية المميزة بأمان وشفافية تامة. جميع ميزات المجتمع الأساسية متاحة مجاناً الآن.',
      annualTitle: 'العضوية المميزة السنوية',
      paymentMethodsTitle: 'طرق الدفع المعتمدة (خارج التطبيق)',
    },
    events: {
      emptyTitle: 'لا توجد فعاليات قادمة حالياً',
      emptyDesc: 'ستظهر هنا جلسات التذوق ولقاءات الباريستات القادمة فور إضافتها من الإدارة.',
      attendeesLabel: 'مشارك',
      locationLabel: 'الموقع:',
      rsvpConfirmed: 'تم تأكيد حضورك ✓ (اضغط للإلغاء)',
      rsvpButton: 'سجّل حضورك',
      freeLabel: 'مجاني',
      priceLabel: 'الدخول:',
      fullBadge: 'اكتمل العدد',
      seatsLabel: 'المقاعد:',
      registrationLink: 'رابط التسجيل',
      openMapDirections: 'الاتجاهات على الخريطة',
    },
    contests: {
      emptyTitle: 'لا توجد مسابقات حالياً',
      emptyDesc: 'تابع هذا القسم للإعلان عن مسابقات اللاتيه آرت والتقطير القادمة في العراق.',
      startDateLabel: 'تبدأ:',
      deadlineLabel: 'ينتهي:',
      upcomingBadge: 'تبدأ قريباً',
      closedBadge: 'انتهى الموعد – التصويت مغلق',
      votingClosedNotice: 'انتهى موعد هذه المسابقة وأُغلق التصويت والمشاركة تلقائياً.',
      notStartedNotice: 'لم تبدأ هذه المسابقة بعد، سيُفتح باب المشاركة في تاريخ البداية.',
      prizeLabel: 'الجائزة:',
      rulesTitle: 'الشروط والأحكام',
      submitEntry: 'أرسل مشاركتك',
      closeForm: 'إغلاق نموذج المشاركة',
      entriesTitle: 'المشاركات والتصويت',
      noEntriesYet: 'لا توجد مشاركات بعد.',
    },
    lessons: {
      title: 'الدروس التعليمية',
      subtitle: 'شروحات عملية للقهوة المختصة من الأساسيات حتى الاحتراف',
      emptyTitle: 'لا توجد دروس منشورة حالياً',
      emptyDesc: 'سيتم نشر الدروس التعليمية الجديدة هنا قريباً.',
      minutesUnit: 'دقيقة',
      instructorLabel: 'المحاضر:',
      watchVideo: 'مشاهدة الفيديو',
      watchOnYoutube: 'مشاهدة على YouTube',
      watchOnInstagram: 'مشاهدة على Instagram',
      allLevels: 'الكل',
    },
    map: {
      nearestCafe: 'الأقرب لي',
      nearestSupplier: 'الأقرب لي',
      directionsGoogle: 'الاتجاهات',
      directionsShort: 'الاتجاهات',
      openPage: 'فتح الصفحة',
      registeredCafesCount: 'كافيه مسجّل ومعتمد',
      registeredSuppliersCount: 'مجهّز مسجّل ومعتمد',
      nearestCafesHeading: 'أقرب الكافيهات المسجلة لموقعك:',
      nearestSuppliersHeading: 'أقرب المجهّزين المسجلين لموقعك:',
      distanceAway: 'يبعد',
      myLocation: 'موقعي الحالي',
      selectedCoords: 'الإحداثيات المحددة',
      geoUnsupported: 'المتصفح لا يدعم تحديد الموقع الجغرافي تلقائياً.',
      geoDenied: 'لم يتم السماح بالوصول لموقعك. يمكنك اختيار المحافظة يدوياً.',
    },
    toolsTabs: {
      ratio: 'النسب والتايمر',
      cost: 'كلفة الكوب',
      timer: 'تايمر',
      dialin: 'المعايرة',
      water: 'الماي',
      mybeans: 'محاصيلي',
    },
    cafeRatings: {
      sectionTitle: 'تجارب الأعضاء',
      rateThisCafe: 'قيّم هذا الكافيه',
      updateMyRating: 'تحديث تقييمي',
      deleteMyRating: 'حذف تقييمي',
      coffeeAxis: 'القهوة',
      serviceAxis: 'الخدمة',
      placeAxis: 'المكان',
      overallAvg: 'المعدل العام',
      ratersCount: 'مقيّم',
      experiencePlaceholder: 'احكيلنا عن تجربتك مع القهوة، الخدمة، وأجواء المكان... (حتى 500 حرف)',
      experienceLabel: 'احكيلنا عن تجربتك',
      selectAllAxesError: 'يرجى اختيار تقييمك للقهوة والخدمة والمكان (من 1 إلى 5) قبل الإرسال.',
      ownerCannotRate: 'بصفتك صاحب الكافيه، لا يمكنك تقييم كافيهك، ويمكنك الرد مرة واحدة على كل تجربة.',
      sortNewest: 'الأحدث',
      sortHighest: 'الأعلى',
      sortLowest: 'الأقل',
      showMore: 'عرض المزيد',
      noExperiencesYet: 'لا توجد تجارب أعضاء لهذا الكافيه بعد. كن أول من يشارك تجربته!',
      ownerReplyLabel: 'رد صاحب الكافيه',
      ownerReplyButton: 'إرسال الرد',
      ownerReplyPlaceholder: 'اكتب ردك الرسمي على تجربة العضو (يُسمح برد واحد فقط)...',
      ownerReplyOnceNote: 'رد واحد لكل تجربة',
      reportExperience: 'إبلاغ',
      hideExperience: 'إخفاء التجربة',
      unhideExperience: 'إظهار التجربة',
      hiddenBadge: 'مخفية من الإدارة',
      saveRatingButton: 'إرسال التقييم',
      memberFallback: 'عضو',
      charCountSuffix: 'حرف',
    },
    cafeOffers: {
      sectionTitle: 'عروض الأعضاء',
      sectionSubtitle: 'خصومات ومزايا حصرية من الكافيهات في العراق لحاملي بطاقة مجتمع القهوة العراقي',
      allGovernorates: 'كل المحافظات',
      noOffersYet: 'لا توجد عروض فعّالة حالياً',
      validUntilLabel: 'ينتهي في',
      expiredBadge: 'منتهي الصلاحية',
      renewButton: 'تجديد',
      renewDateLabel: 'تاريخ الانتهاء الجديد',
      saveRenew: 'حفظ التجديد',
      openCafe: 'فتح الكافيه',
      guestCta: 'سجّل عضويتك للاستفادة',
      showMyCard: 'أظهر بطاقتي',
      maxActiveLimit: 'الحد الأقصى 5 عروض فعّالة لكل كافيه. احذف أو انتظر انتهاء أحد العروض أولاً.',
      validUntilRequired: 'تاريخ انتهاء العرض إلزامي ويجب أن يكون اليوم أو لاحقاً.',
      onlyApprovedNote: 'يمكن نشر العروض فقط بعد اعتماد الكافيه من الإدارة (بحد أقصى 5 عروض فعّالة).',
      cardModalTitle: 'بطاقة عضويتك الرقمية',
      cardModalHint: 'أظهر هذه البطاقة للكاشير في الكافيه للاستفادة من العرض',
    },
    top10: {
      sectionTitle: 'أفضل 10 كافيهات',
      tabIraq: 'العراق',
      tabByGovernorate: 'حسب المحافظة',
      emptyGovernorate: 'كن أول من يقيّم كافيهات العراق',
      footerNote: 'الترتيب حسب تقييم الأعضاء فقط',
      ratingsUnit: 'تقييم',
      selectGovernorate: 'اختر المحافظة',
    },
    notFound: {
      title: 'الصفحة غير موجودة',
      description: 'عذراً، الرابط الذي فتحته غير موجود أو تم نقله. يمكنك العودة إلى الصفحة الرئيسية لتصفح مجتمع القهوة العراقي.',
      backHome: 'العودة إلى الرئيسية',
    },
    notices: {
      publicPhoneNotice: 'هذا الرقم سيظهر لمن يرى الإعلان',
      customGrinderOption: 'طاحونة أخرى (اكتب اسمها)',
      customGrinderPlaceholder: 'مثال: Baratza Encore أو Timemore C3',
      customGrinderLabel: 'اسم الطاحونة (اختياري)',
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
      sectionsCount: 'بەش',
      baristaOfWeek: 'باریستای هەفتە',
      currentContest: 'پێشبڕکێی ئێستا',
      upcomingEvents: 'بۆنە داهاتووەکان',
      noUpcomingEvents: 'هیچ بۆنەیەکی داهاتوو لە ئێستادا نییە.',
      settings: 'ڕێکخستن و هەژمار',
      languageLabel: 'زمان',
      privacyPolicy: 'سیاسەتی تایبەتمەندی',
      blockedUsers: 'بەکارهێنەرە بلۆککراوەکان',
      guestWelcome: 'بەخێربێیت بۆ کۆمەڵگای قاوەی عێراقی',
      guestDescription:
        'بە خۆڕایی سەیری برژاندنگەکان و ڕێچکەکان بکە، یان بچۆ ژوورەوە بۆ وەرگرتنی کارتی ئەندامێتی IQC و بەشداریکردن.',
      signUpNow: 'چوونەژوورەوە / تۆمارکردن',
      points: 'خاڵ',
      level: 'ئاست',
      viewAll: 'بینینی هەمووی',
      memberCard: 'کارتی ئەندامێتی دیجیتاڵی',
      tonbonCrops: 'برژاندنگەکانی عێراق',
      welcomePrefix: 'بەخێربێیت',
      participateOrVote: 'بەشداری بکە یان دەنگ بدە',
      entriesLabel: 'بەشداربووان',
      noSearchResults: 'هیچ ئەنجامێک نەدۆزرایەوە بۆ',
      clearSearch: 'سڕینەوەی گەڕان',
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
      retry: 'هەوڵدانەوە',
      loading: 'چاوەڕوانبە...',
      empty: 'هیچ شتێک نەدۆزرایەوە',
      officialSponsor: 'سپۆنسەری فەرمی',
      verified: 'پشتڕاستکراوە',
      premium: 'تایبەت',
      guestMode: 'میوان',
      notifications: 'ئاگادارکردنەوەکان',
      profile: 'پڕۆفایل',
      cloudAccount: 'هەژماری هەور',
      googleSignIn: 'چوونەژوورەوە بە Google',
      phoneSignIn: 'چوونەژوورەوە بە ژمارەی مۆبایل',
      signOut: 'چوونەدەرەوە',
      comingSoon: 'بەم زووانە',
      closed: 'داخراوە',
      open: 'کراوەیە',
    },
    auth: {
      joinTitle: 'چوونەژوورەوە بۆ کۆمەڵگای قاوە',
      completeProfileTitle: 'تەواوکردنی پڕۆفایلی ئەندامێتی',
      subtitle: 'کارتی ئەندامێتی دیجیتاڵی IQC بە خۆڕایی وەربگرە',
      googleButton: 'بەردەوامبوون بە هەژماری Google',
      googleConnecting: 'پەیوەندیکردن بە Google...',
      orPhone: 'یان پشتڕاستکردنەوە بە کۆدی SMS',
      phoneLabel: 'ژمارەی مۆبایلی عێراقی (07XXXXXXXXX)',
      sendSmsCode: 'ناردنی کۆدی SMS',
      sendingSms: 'ناردنی کۆد...',
      smsCodeLabel: 'کۆدی پشتڕاستکردنەوە بنووسە (٦ ژمارە)',
      verifySmsButton: 'پشتڕاستکردنەوە',
      verifying: 'پشکنین...',
      changePhone: 'گۆڕینی ژمارە',
      smsSentNotice: 'کۆدی پشتڕاستکردنەوە بە SMS نێردرا بۆ ژمارە',
      fullNameLabel: 'ناوی تەواو *',
      privatePhoneLabel: 'ژمارەی مۆبایلی عێراقی (نهێنی – تەنها بۆ بەڕێوەبەر) *',
      categoryLabel: 'جۆر *',
      governorateLabel: 'پارێزگا *',
      workplaceLabel: 'شوێنی کار (کافێ یان برژاندنگە – ئارەزوومەندانە)',
      consentLabel:
        'بە ئارەزوومەندانە ڕازیم بەڕێوەبەرایەتی کۆمەڵگا و محمصة طن بن پەیوەندیم پێوە بکەن بۆ ئۆفەر و بۆنەکان. (ئارەزوومەندانەیە و ژمارەکەت نهێنی دەمێنێتەوە).',
      saveProfileButton: 'پاشەکەوتکردن و دەرکردنی کارت',
      savingProfile: 'پاشەکەوتکردن لە هەور...',
      signedInAs: 'هەژمارەکەت پشتڕاستکرایەوە:',
    },
    guestGate: {
      titlePrefix: 'بەشی «',
      titleSuffix: '» تایبەتە بە ئەندامانی کۆمەڵگا',
      description:
        'میوانەکان دەتوانن برژاندنگەکان و ڕێچکەکان و کافێکان ببینن، بەڵام بڵاوکراوەکان و کارەکان پێویستیان بە چوونەژوورەوەیە بۆ پاراستنی تایبەتمەندی ئەندامان.',
      actionButton: 'چوونەژوورەوە / تۆمارکردنی خۆڕایی',
    },
    premium: {
      comingSoonTitle: 'ئەندامێتی تایبەت بەم زووانە چالاک دەکرێت',
      comingSoonDesc:
        'ئێستا کاردەکەین لەسەر پەسەندکردنی هەژماری فەرمی پارەدان. هەموو تایبەتمەندییە سەرەکییەکانی کۆمەڵگا بە خۆڕایی بەردەستن.',
      annualTitle: 'ئەندامێتی تایبەتی ساڵانە',
      paymentMethodsTitle: 'شێوازەکانی پارەدانی پەسەندکراو',
    },
    events: {
      emptyTitle: 'هیچ بۆنەیەکی داهاتوو لە ئێستادا نییە',
      emptyDesc: 'دانیشتنەکانی تامکردن و کۆبوونەوەکانی داهاتوو لێرە دەردەکەون هەر کە زیادکران.',
      attendeesLabel: 'بەشداربوو',
      locationLabel: 'شوێن:',
      rsvpConfirmed: 'ئامادەبوونت پشتڕاستکرایەوە ✓ (بۆ هەڵوەشاندنەوە کلیک بکە)',
      rsvpButton: 'تۆمارکردنی ئامادەبوون',
      freeLabel: 'خۆڕایی',
      priceLabel: 'نرخ:',
      fullBadge: 'ژمارە تەواوبووە',
      seatsLabel: 'کورسییەکان:',
      registrationLink: 'بەستەری تۆمارکردن',
      openMapDirections: 'ڕێنمایی لەسەر نەخشە',
    },
    contests: {
      emptyTitle: 'هیچ پێشبڕکێیەک لە ئێستادا نییە',
      emptyDesc: 'بۆ پێشبڕکێکانی لاتی ئارت و دڵۆپاندن چاودێری ئەم بەشە بکە.',
      startDateLabel: 'دەستپێدەکات:',
      deadlineLabel: 'کۆتایی دێت:',
      upcomingBadge: 'بەم زووانە دەستپێدەکات',
      closedBadge: 'کات تەواوبوو – دەنگدان داخراوە',
      votingClosedNotice: 'ماوەی ئەم پێشبڕکێیە تەواوبوو و دەنگدان بە شێوەیەکی خۆکار داخرا.',
      notStartedNotice: 'ئەم پێشبڕکێیە هێشتا دەستی پێنەکردووە، بەشداریکردن لە بەرواری دەستپێکردندا دەکرێتەوە.',
      prizeLabel: 'خەڵات:',
      rulesTitle: 'مەرج و ڕێنماییەکان',
      submitEntry: 'ناردنی بەشداربوون',
      closeForm: 'داخستنی فۆرم',
      entriesTitle: 'بەشداربووان و دەنگدان',
      noEntriesYet: 'تا ئێستا هیچ بەشدارییەک نییە.',
    },
    lessons: {
      title: 'وانە فێرکارییەکان',
      subtitle: 'ڕوونکردنەوەی کردەیی بۆ قاوەی تایبەت لە بنەماوە تا پیشەگەری',
      emptyTitle: 'لە ئێستادا هیچ وانەیەک بڵاونەکراوەتەوە',
      emptyDesc: 'وانە فێرکارییە نوێیەکان بەم زووانە لێرە بڵاودەکرێنەوە.',
      minutesUnit: 'خولەک',
      instructorLabel: 'مامۆستا:',
      watchVideo: 'بینینی ڤیدیۆ',
      watchOnYoutube: 'بینین لەسەر YouTube',
      watchOnInstagram: 'بینین لەسەر Instagram',
      allLevels: 'هەموو',
    },
    map: {
      nearestCafe: 'نزیکترین لە منەوە',
      nearestSupplier: 'نزیکترین لە منەوە',
      directionsGoogle: 'ڕێنمایی',
      directionsShort: 'ڕێنمایی',
      openPage: 'کردنەوەی پەڕە',
      registeredCafesCount: 'کافێی تۆمارکراو و پەسەندکراو',
      registeredSuppliersCount: 'دابینکەری تۆمارکراو و پەسەندکراو',
      nearestCafesHeading: 'نزیکترین کافێ تۆمارکراوەکان لە تۆوە:',
      nearestSuppliersHeading: 'نزیکترین دابینکەرە تۆمارکراوەکان لە تۆوە:',
      distanceAway: 'دووری',
      myLocation: 'شوێنی ئێستام',
      selectedCoords: 'پۆتانە هەڵبژێردراوەکان',
      geoUnsupported: 'وێبگەڕەکەت پشتگیری دۆزینەوەی شوێن ناکات.',
      geoDenied: 'ڕێگە بە دۆزینەوەی شوێنەکەت نەدرا. دەتوانیت پارێزگا هەڵبژێریت.',
    },
    toolsTabs: {
      ratio: 'ڕێژە و کاتژمێر',
      cost: 'تێچووی کوپ',
      timer: 'کاتژمێر',
      dialin: 'عەیارکردن',
      water: 'ئاو',
      mybeans: 'قاوەکانم',
    },
    cafeRatings: {
      sectionTitle: 'ئەزموونەکانی ئەندامان',
      rateThisCafe: 'ئەم کافێیە هەڵبسەنگێنە',
      updateMyRating: 'نوێکردنەوەی هەڵسەنگاندنم',
      deleteMyRating: 'سڕینەوەی هەڵسەنگاندنم',
      coffeeAxis: 'قاوە',
      serviceAxis: 'خزمەتگوزاری',
      placeAxis: 'شوێن',
      overallAvg: 'تێکڕای گشتی',
      ratersCount: 'هەڵسەنگێنەر',
      experiencePlaceholder: 'باسی ئەزموونەکەت لەگەڵ قاوە، خزمەتگوزاری و شوێنەکە بکە... (تا ٥٠٠ پیت)',
      experienceLabel: 'باسی ئەزموونەکەت بکە',
      selectAllAxesError: 'تکایە هەڵسەنگاندن بۆ قاوە و خزمەتگوزاری و شوێن هەڵبژێرە (١ تا ٥).',
      ownerCannotRate: 'وەک خاوەنی کافێ ناتوانیت کافێی خۆت هەڵبسەنگێنیت، تەنها دەتوانیت یەک جار وەڵامی هەر ئەزموونێک بدەیتەوە.',
      sortNewest: 'نوێترین',
      sortHighest: 'بەرزترین',
      sortLowest: 'نزمترین',
      showMore: 'بینینی زیاتر',
      noExperiencesYet: 'تا ئێستا هیچ ئەزموونێکی ئەندامان بۆ ئەم کافێیە نییە.',
      ownerReplyLabel: 'وەڵامی خاوەنی کافێ',
      ownerReplyButton: 'ناردنی وەڵام',
      ownerReplyPlaceholder: 'وەڵامی فەرمیت بنووسە (تەنها یەک وەڵام ڕێگەپێدراوە)...',
      ownerReplyOnceNote: 'یەک وەڵام بۆ هەر ئەزموونێک',
      reportExperience: 'سکاڵا',
      hideExperience: 'شاردنەوەی ئەزموون',
      unhideExperience: 'پیشاندانی ئەزموون',
      hiddenBadge: 'شاردراوەتەوە لەلایەن بەڕێوەبەر',
      saveRatingButton: 'ناردنی هەڵسەنگاندن',
      memberFallback: 'ئەندام',
      charCountSuffix: 'پیت',
    },
    cafeOffers: {
      sectionTitle: 'ئۆفەرەکانی ئەندامان',
      sectionSubtitle: 'داشکاندن و تایبەتمەندییەکانی کافێ پەسەندکراوەکان بۆ هەڵگرانی کارتی ئەندامێتی',
      allGovernorates: 'هەموو پارێزگاکان',
      noOffersYet: 'لە ئێستادا هیچ ئۆفەرێکی چالاک نییە',
      validUntilLabel: 'کۆتایی دێت لە',
      expiredBadge: 'بەسەرچووە',
      renewButton: 'نوێکردنەوە',
      renewDateLabel: 'بەرواری نوێی کۆتایی',
      saveRenew: 'پاشەکەوتکردن',
      openCafe: 'کردنەوەی کافێ',
      guestCta: 'تۆمار بکە بۆ سوودوەرگرتن',
      showMyCard: 'پیشاندانی کارتەکەم',
      maxActiveLimit: 'زۆرترین ژمارە ٥ ئۆفەری چالاکە بۆ هەر کافێیەک.',
      validUntilRequired: 'بەرواری کۆتایی ئۆفەر پێویستە.',
      onlyApprovedNote: 'ئۆفەرەکان تەنها دوای پەسەندکردنی کافێ بڵاودەکرێنەوە (زۆرترین ٥ ئۆفەری چالاک).',
      cardModalTitle: 'کارتی ئەندامێتی دیجیتاڵیت',
      cardModalHint: 'ئەم کارتە پیشانی کاشێری کافێ بدە بۆ وەرگرتنی داشکاندنەکە',
    },
    top10: {
      sectionTitle: 'باشترین ١٠ کافێ',
      tabIraq: 'عێراق',
      tabByGovernorate: 'بەپێی پارێزگا',
      emptyGovernorate: 'ببە بە یەکەم کەس کە کافێکانی عێراق هەڵدەسەنگێنێت',
      footerNote: 'ڕیزبەندی تەنها بەپێی هەڵسەنگاندنی ئەندامانە',
      ratingsUnit: 'هەڵسەنگاندن',
      selectGovernorate: 'پارێزگا هەڵبژێرە',
    },
    notFound: {
      title: 'پەڕەکە نەدۆزرایەوە',
      description: 'ببورە، ئەم بەستەرە بوونی نییە یان گوازراوەتەوە. دەتوانیت بگەڕێیتەوە بۆ پەڕەی سەرەکی.',
      backHome: 'گەڕانەوە بۆ سەرەکی',
    },
    notices: {
      publicPhoneNotice: 'ئەم ژمارەیە بۆ هەر کەسێک دەردەکەوێت کە ڕیکلامەکە دەبینێت',
      customGrinderOption: 'ئاشێکی تر (ناوەکەی بنووسە)',
      customGrinderPlaceholder: 'نموونە: Baratza Encore یان Timemore C3',
      customGrinderLabel: 'ناوی ئاشی قاوە (ئارەزوومەندانە)',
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
      sectionsCount: 'sections',
      baristaOfWeek: 'Barista of the Week',
      currentContest: 'Active Contest',
      upcomingEvents: 'Upcoming Events',
      noUpcomingEvents: 'No upcoming events scheduled yet.',
      settings: 'Settings & Account',
      languageLabel: 'Language',
      privacyPolicy: 'Privacy Policy',
      blockedUsers: 'Blocked Users',
      guestWelcome: 'Welcome to Iraqi Coffee Community',
      guestDescription:
        'Browse Iraqi roasteries, specialty crops, cafes, and brew recipes for free, or sign in to get your digital IQC membership card.',
      signUpNow: 'Sign In / Create Account',
      points: 'pts',
      level: 'Level',
      viewAll: 'View All',
      memberCard: 'Digital Membership Card',
      tonbonCrops: 'Iraqi Roasteries',
      welcomePrefix: 'Hello',
      participateOrVote: 'Enter or Vote Now',
      entriesLabel: 'entries',
      noSearchResults: 'No matching results for',
      clearSearch: 'Clear search',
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
      retry: 'Retry',
      loading: 'Loading...',
      empty: 'Nothing here yet',
      officialSponsor: 'Official Sponsor',
      verified: 'Verified',
      premium: 'Premium',
      guestMode: 'Visitor',
      notifications: 'Notifications',
      profile: 'Profile',
      cloudAccount: 'Cloud Account',
      googleSignIn: 'Sign in with Google',
      phoneSignIn: 'Sign in with Iraqi Phone',
      signOut: 'Sign Out',
      comingSoon: 'Coming Soon',
      closed: 'Closed',
      open: 'Open',
    },
    auth: {
      joinTitle: 'Sign In to Iraqi Coffee Community',
      completeProfileTitle: 'Complete Your Member Profile',
      subtitle: 'Get your free digital IQC membership card',
      googleButton: 'Continue with Google',
      googleConnecting: 'Connecting to Google...',
      orPhone: 'Or verify via real SMS code',
      phoneLabel: 'Iraqi Phone Number (07XXXXXXXXX)',
      sendSmsCode: 'Send SMS Verification Code',
      sendingSms: 'Sending SMS...',
      smsCodeLabel: 'Enter 6-digit SMS code',
      verifySmsButton: 'Verify Code',
      verifying: 'Verifying...',
      changePhone: 'Change Number',
      smsSentNotice: 'A real SMS verification code was sent to',
      fullNameLabel: 'Full Name *',
      privatePhoneLabel: 'Iraqi Phone (Private – Admin only) *',
      categoryLabel: 'Category *',
      governorateLabel: 'Governorate *',
      workplaceLabel: 'Workplace (Cafe or Roastery – optional)',
      consentLabel:
        'Optional: Allow community admins & TonBon Roastery to contact me on this number for offers and events. (Your number stays private from other members).',
      saveProfileButton: 'Save Membership & Issue Card',
      savingProfile: 'Saving to cloud...',
      signedInAs: 'Verified account:',
    },
    guestGate: {
      titlePrefix: '"',
      titleSuffix: '" is for registered members',
      description:
        'Visitors can browse roasteries, specialty crops, recipes, cafes, suppliers, used market, lessons, events, contests, glossary, and tools. Member profiles, posts, jobs, posting, and ratings require a free account.',
      actionButton: 'Sign In / Join Free',
    },
    premium: {
      comingSoonTitle: 'Premium Membership Coming Soon',
      comingSoonDesc:
        'We are finalizing the official payment account before launching Premium subscriptions. All core community features are free to use right now.',
      annualTitle: 'Annual Premium Membership',
      paymentMethodsTitle: 'Official Payment Methods',
    },
    events: {
      emptyTitle: 'No upcoming events yet',
      emptyDesc: 'Upcoming cuppings, workshops, and barista meetups will appear here once published.',
      attendeesLabel: 'attending',
      locationLabel: 'Location:',
      rsvpConfirmed: 'RSVP Confirmed ✓ (Tap to cancel)',
      rsvpButton: 'Attend Event',
      freeLabel: 'Free',
      priceLabel: 'Entry:',
      fullBadge: 'Full',
      seatsLabel: 'Seats:',
      registrationLink: 'Registration Link',
      openMapDirections: 'Directions on Map',
    },
    contests: {
      emptyTitle: 'No contests right now',
      emptyDesc: 'Check back soon for latte art, pour-over, and espresso competitions across Iraq.',
      startDateLabel: 'Starts:',
      deadlineLabel: 'Ends:',
      upcomingBadge: 'Starts Soon',
      closedBadge: 'Ended – Voting Closed',
      votingClosedNotice: 'This contest has passed its deadline and voting is automatically closed.',
      notStartedNotice: 'This contest has not started yet. Entries will open on the start date.',
      prizeLabel: 'Prize:',
      rulesTitle: 'Rules & Terms',
      submitEntry: 'Submit Entry',
      closeForm: 'Close Entry Form',
      entriesTitle: 'Entries & Voting',
      noEntriesYet: 'No entries submitted yet.',
    },
    lessons: {
      title: 'Educational Lessons',
      subtitle: 'Practical specialty coffee guides from fundamentals to mastery',
      emptyTitle: 'No published lessons yet',
      emptyDesc: 'New educational lessons will appear here once published.',
      minutesUnit: 'min',
      instructorLabel: 'Instructor:',
      watchVideo: 'Watch Video',
      watchOnYoutube: 'Watch on YouTube',
      watchOnInstagram: 'Watch on Instagram',
      allLevels: 'All',
    },
    map: {
      nearestCafe: 'Nearest to me',
      nearestSupplier: 'Nearest to me',
      directionsGoogle: 'Directions',
      directionsShort: 'Directions',
      openPage: 'Open Page',
      registeredCafesCount: 'verified registered cafes',
      registeredSuppliersCount: 'verified registered suppliers',
      nearestCafesHeading: 'Nearest registered cafes to you:',
      nearestSuppliersHeading: 'Nearest registered suppliers to you:',
      distanceAway: 'Distance',
      myLocation: 'My Location',
      selectedCoords: 'Selected Coordinates',
      geoUnsupported: 'Your browser does not support geolocation.',
      geoDenied: 'Location access denied. Select a governorate manually.',
    },
    toolsTabs: {
      ratio: 'Brew & Timer',
      cost: 'Cup Cost',
      timer: 'Timer',
      dialin: 'Dial-In',
      water: 'Water',
      mybeans: 'My Beans',
    },
    cafeRatings: {
      sectionTitle: 'Member Experiences',
      rateThisCafe: 'Rate this Cafe',
      updateMyRating: 'Update My Rating',
      deleteMyRating: 'Delete Rating',
      coffeeAxis: 'Coffee',
      serviceAxis: 'Service',
      placeAxis: 'Atmosphere',
      overallAvg: 'Overall Rating',
      ratersCount: 'ratings',
      experiencePlaceholder: 'Tell us about your experience with the coffee, service, and space... (up to 500 chars)',
      experienceLabel: 'Tell us about your experience',
      selectAllAxesError: 'Please select a score (1–5) for Coffee, Service, and Atmosphere before submitting.',
      ownerCannotRate: 'As the cafe owner, you cannot rate your own cafe. You may post one official reply per experience.',
      sortNewest: 'Newest',
      sortHighest: 'Highest',
      sortLowest: 'Lowest',
      showMore: 'Show More',
      noExperiencesYet: 'No member experiences yet for this cafe. Be the first to share!',
      ownerReplyLabel: 'Cafe Owner Reply',
      ownerReplyButton: 'Send Reply',
      ownerReplyPlaceholder: 'Write your official reply (one reply allowed per review)...',
      ownerReplyOnceNote: 'One reply per review',
      reportExperience: 'Report',
      hideExperience: 'Hide Review',
      unhideExperience: 'Unhide Review',
      hiddenBadge: 'Hidden by Admin',
      saveRatingButton: 'Submit Rating',
      memberFallback: 'Member',
      charCountSuffix: 'chars',
    },
    cafeOffers: {
      sectionTitle: 'Member Offers',
      sectionSubtitle: 'Exclusive discounts from approved cafes for Iraqi Coffee Community cardholders',
      allGovernorates: 'All Governorates',
      noOffersYet: 'No active offers right now',
      validUntilLabel: 'Expires',
      expiredBadge: 'Expired',
      renewButton: 'Renew',
      renewDateLabel: 'New Expiry Date',
      saveRenew: 'Save Renewal',
      openCafe: 'Open Cafe',
      guestCta: 'Join Free to Claim',
      showMyCard: 'Show My Card',
      maxActiveLimit: 'Maximum 5 active offers per cafe. Remove or wait for an offer to expire first.',
      validUntilRequired: 'Expiry date is required and must be today or in the future.',
      onlyApprovedNote: 'Offers can only be published for approved cafes (up to 5 active offers).',
      cardModalTitle: 'Your Digital Membership Card',
      cardModalHint: 'Show this card at the cafe cashier to redeem the member offer',
    },
    top10: {
      sectionTitle: 'Top 10 Cafes',
      tabIraq: 'Iraq',
      tabByGovernorate: 'By Governorate',
      emptyGovernorate: 'Be the first to rate cafes in Iraq',
      footerNote: 'Ranked by member ratings only',
      ratingsUnit: 'ratings',
      selectGovernorate: 'Select Governorate',
    },
    notFound: {
      title: 'Page Not Found',
      description: 'Sorry, the page you requested does not exist or has been moved. Return to the home page to explore Iraqi Coffee Community.',
      backHome: 'Back to Home',
    },
    notices: {
      publicPhoneNotice: 'This number will be visible to anyone who sees the listing',
      customGrinderOption: 'Other grinder (type its name)',
      customGrinderPlaceholder: 'e.g. Baratza Encore or Timemore C3',
      customGrinderLabel: 'Grinder Name (optional)',
    },
  },
};

export function isRtlLanguage(lang: Language): boolean {
  return lang === 'ar' || lang === 'ku';
}
