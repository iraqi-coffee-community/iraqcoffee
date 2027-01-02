import { Language } from '../types';

export interface Translations {
  appName: string;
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
    favorites: string;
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
    loadMore: string;
    loadingMore: string;
    all: string;
    copy: string;
    print: string;
    memberFallback: string;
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
    nextDayLabel: string;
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
  market: {
    title: string;
    subtitle: string;
    addListing: string;
    allGovernorates: string;
    emptyTitle: string;
    emptyDesc: string;
    statusPending: string;
    statusSold: string;
    statusRejected: string;
    statusAvailable: string;
    signInForPhone: string;
    markSold: string;
    reportListing: string;
    formTitleNew: string;
    formTitleEdit: string;
    itemTitleLabel: string;
    priceLabel: string;
    descLabel: string;
    photosLabel: string;
    addPhotos: string;
    submitNew: string;
    submitEdit: string;
  };
  community: {
    guestGateTitle: string;
    postsTab: string;
    askTab: string;
    composerLabel: string;
    composerPlaceholder: string;
    attachPhoto: string;
    removePhoto: string;
    publish: string;
    emptyPostsTitle: string;
    emptyPostsDesc: string;
    likeUnit: string;
    commentUnit: string;
    addCommentPlaceholder: string;
    certifiedExpert: string;
    askHeading: string;
    askSubtitle: string;
    requestExpert: string;
    questionTitleLabel: string;
    questionDetailsLabel: string;
    sendQuestion: string;
    askerLabel: string;
    waitingForExpert: string;
    bestAnswer: string;
    markBestAnswer: string;
    editedTag: string;
    publishAnswer: string;
    expertOnlyNote: string;
    answerPlaceholder: string;
    showMoreComments: string;
  };
  notifications: {
    title: string;
    markAllRead: string;
    emptyTitle: string;
    emptyDesc: string;
  };
  consultations: {
    badge: string;
    heading: string;
    subtitle: string;
    formTitle: string;
    fullNameLabel: string;
    phoneLabel: string;
    govLabel: string;
    budgetLabel: string;
    conceptLabel: string;
    conceptPlaceholder: string;
    submitBtn: string;
    previousRequests: string;
    statusPending: string;
    statusApproved: string;
    statusClosed: string;
  };
  leaderboard: {
    guestGateTitle: string;
    infoPrefix: string;
    levelsTrack: string;
    emptyTitle: string;
    emptyDesc: string;
    pointsUnit: string;
  };
  passport: {
    title: string;
    subtitle: string;
    stampsUnit: string;
    signInPrompt: string;
    signInAction: string;
    roasteriesHeading: string;
    cafesHeading: string;
    emptyRoasteries: string;
    emptyCafes: string;
    verifiedVisit: string;
    visitsUnit: string;
    lastVisit: string;
    stampAction: string;
  };
  journal: {
    newEntryTitle: string;
    coffeePlaceholder: string;
    roasterPlaceholder: string;
    acidity: string;
    sweetness: string;
    body: string;
    notesPlaceholder: string;
    saveBtn: string;
    emptyTitle: string;
    emptyDesc: string;
  };
  glossary: {
    searchPlaceholder: string;
    emptyTitle: string;
  };
  templates: {
    exportPdf: string;
    print: string;
  };
  invite: {
    title: string;
    subtitle: string;
  };
  blocked: {
    title: string;
    emptyTitle: string;
    emptyDesc: string;
    unblockBtn: string;
  };
  privacy: {
    title: string;
    intro: string;
    s1Title: string;
    s1Body: string;
    s2Title: string;
    s2Body: string;
    s3Title: string;
    s3Body: string;
    s4Title: string;
    s4Body: string;
    s5Title: string;
    s5Body: string;
  };
  cafeTeam: {
    barTeamTitle: string;
    manageTeamTitle: string;
    addBaristaButton: string;
    searchMemberPlaceholder: string;
    roleLabel: string;
    roleHeadBarista: string;
    roleBarista: string;
    roleTrainee: string;
    sendInviteButton: string;
    addMyselfButton: string;
    pendingInvitesTitle: string;
    activeMembersTitle: string;
    cancelInviteButton: string;
    removeMemberButton: string;
    confirmRemoveMember: string;
    declinedBadge: string;
    inviteSentToast: string;
    inviteNotificationTitle: string;
    acceptButton: string;
    declineButton: string;
    acceptPublicNote: string;
    worksAtPrefix: string;
    leaveTeamButton: string;
    confirmLeaveTeam: string;
    allowNewInviteButton: string;
    inviteInvalidError: string;
    loadError: string;
    emptyOwnerPrompt: string;
    myInvitesTitle: string;
    myWorkplacesTitle: string;
    declinedInvitesTitle: string;
    memberInviteSuffix: string;
    noMemberMatch: string;
    alreadyInTeam: string;
    actionError: string;
    addedMyselfToast: string;
  };
  cafeFeatures: {
    sectionTitle: string;
    editButton: string;
    saveButton: string;
    savedToast: string;
    saveError: string;
    emptyState: string;
    smokingTitle: string;
    smokingUnset: string;
    hoursTitle: string;
    copyToAllDays: string;
    openNow: string;
    closedNow: string;
    open24h: string;
    closedDay: string;
    unsetDay: string;
    customHours: string;
    fromLabel: string;
    toLabel: string;
    claimUnclaimedPrompt: string;
    searchPlaceholder: string;
    allFiltersButton: string;
    clearAllButton: string;
    clearFiltersButton: string;
    showResultsPrefix: string;
    showResultsSuffix: string;
    noFilterMatches: string;
    quickOpenNow: string;
    quickNoSmoking: string;
  };
  cafeMenu: {
    menuButton: string;
    qrButton: string;
    pageTitlePrefix: string;
    emptyVisitor: string;
    addMenuButton: string;
    editMenuButton: string;
    loadError: string;
    searchPlaceholder: string;
    allSections: string;
    soldOutBadge: string;
    availableToggle: string;
    soldOutToggle: string;
    previewButton: string;
    backToEditButton: string;
    saveButton: string;
    savingButton: string;
    savedToast: string;
    saveError: string;
    conflictTitle: string;
    conflictBody: string;
    conflictReloadButton: string;
    conflictOverwriteButton: string;
    unsavedTitle: string;
    unsavedStayButton: string;
    unsavedLeaveButton: string;
    sectionsTitle: string;
    addSectionButton: string;
    sectionNamePlaceholder: string;
    itemsTitle: string;
    addItemButton: string;
    itemNamePlaceholder: string;
    itemDescPlaceholder: string;
    itemPricePlaceholder: string;
    itemPhotoButton: string;
    removePhotoButton: string;
    qrModalTitle: string;
    qrModalHint: string;
    qrDownloadButton: string;
    qrDownloadedToast: string;
    noSearchMatches: string;
    backToCafeButton: string;
    currencySuffix: string;
  };
  cafeOps: {
    pageTitle: string;
    openOpsButton: string;
    teamOnlyMessage: string;
    loadError: string;
    actionError: string;
    activateTitle: string;
    activateDescription: string;
    activateButton: string;
    activatedToast: string;
    notActivatedForStaff: string;
    trialStatusLabel: string;
    subscribedStatusLabel: string;
    reminder14Days: string;
    reminder3Days: string;
    expiredMessage: string;
    todayTabLabel: string;
    monitorTabLabel: string;
    attendanceCardTitle: string;
    checkInButton: string;
    checkOutButton: string;
    checkedInToast: string;
    checkedOutToast: string;
    checkoutCorrectedBadge: string;
    attendancePrivacyNote: string;
    lastApprovedDialInOwn: string;
    lastApprovedDialInCafe: string;
    myLogsTodayTitle: string;
    todayLogsTitle: string;
    notDoneYet: string;
    recordButton: string;
    incompleteChecklistWarning: string;
    submitAnywayButton: string;
    fridgeTempAlert: string;
    saveLogButton: string;
    logSavedToast: string;
    myUpcomingShiftsTitle: string;
    noUpcomingShifts: string;
    myStaffNotesTitle: string;
    todaySummaryTitle: string;
    missingLabel: string;
    deletedToast: string;
    weeklyShiftsTitle: string;
    copyPrevWeekButton: string;
    noPrevWeekShifts: string;
    copiedPrevWeekToast: string;
    shiftSavedToast: string;
    attendanceComparisonTitle: string;
    noCheckoutBadge: string;
    fixCheckoutButton: string;
    checkoutCorrectedToast: string;
    weeklySummaryTitle: string;
    staffNotesTitle: string;
    staffNoteVisibilityHint: string;
    noteSavedToast: string;
    exportPrintTitle: string;
    exportCsvButton: string;
    exportingButton: string;
    printButton: string;
    refreshButton: string;
    refreshError: string;
    remainingLabel: string;
    dayUnit: string;
    untilLabel: string;
    showingLatest500Notice: string;
    yesterdayCheckInPrefix: string;
    checkoutExpiredNotice: string;
    doneLabel: string;
    todayLabel: string;
    yesterdayLabel: string;
    nextDayLabel: string;
    logOpening: string;
    logClosing: string;
    logDialin: string;
    logTempsWater: string;
    logWaste: string;
    logCleaningWeekly: string;
    logCleaningMonthly: string;
    tasteSour: string;
    tasteBalanced: string;
    tasteBitter: string;
    wasteMilkMl: string;
    wasteShotsCount: string;
    wasteBeansG: string;
    wasteOther: string;
    grinderLabel: string;
    gramUnit: string;
    secUnit: string;
    cropPlaceholder: string;
    roasteryPlaceholder: string;
    grinderPlaceholder: string;
    grindSettingPlaceholder: string;
    dosePlaceholder: string;
    yieldPlaceholder: string;
    timeSecPlaceholder: string;
    tempCPlaceholder: string;
    autoRatioLabel: string;
    tasteLabel: string;
    approvedDialInCheckbox: string;
    fridgeNamePlaceholder: string;
    fridgeDefaultPrefix: string;
    milkFridgeDefault: string;
    deleteFridgeAria: string;
    addFridgeButton: string;
    tdsLabel: string;
    tdsPlaceholder: string;
    wasteAmountPlaceholder: string;
    wasteReasonPlaceholder: string;
    optionalNotePlaceholder: string;
    errCompleteName: string;
    errCropRequired: string;
    errDoseYieldRequired: string;
    errTimeRequired: string;
    errFridgeInvalid: string;
    errTempOrTdsRequired: string;
    errWasteQtyRequired: string;
    missingItemsCountLabel: string;
    deleteLogAria: string;
    prevWeekAria: string;
    nextWeekAria: string;
    selectTeamMemberOption: string;
    selectMemberOption: string;
    fromLabel: string;
    toLabel: string;
    overnightShiftHint: string;
    shiftNotePlaceholder: string;
    updateShiftButton: string;
    saveShiftButton: string;
    addShiftButton: string;
    noScheduledShifts: string;
    editShiftAria: string;
    deleteShiftAria: string;
    noAttendanceOrShiftsDay: string;
    lateMinutesPrefix: string;
    minuteUnit: string;
    scheduledLabel: string;
    unscheduledLabel: string;
    actualLabel: string;
    noCheckInLabel: string;
    correctedByLabel: string;
    managerFallbackLabel: string;
    saveCorrectionButton: string;
    noActiveTeamMembers: string;
    logsCountLabel: string;
    attendanceCountLabel: string;
    lateCountLabel: string;
    staffNotePlaceholder: string;
    addNoteButton: string;
    noStaffNotes: string;
    deleteNoteAria: string;
    errSelectActiveMember: string;
    errInvalidShiftRange: string;
    errInvalidTimeFormat: string;
    errCheckoutBeforeIn: string;
    errCheckoutAfter24h: string;
    errCheckoutInFuture: string;
    errStaffNoteInvalid: string;
    errExportInvalidDates: string;
    errExportInvertedRange: string;
    errExportExceeds92Days: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  ar: {
    appName: 'مجتمع القهوة العراقي',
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
      favorites: 'مفضلتي',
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
      loadMore: 'عرض المزيد',
      loadingMore: 'جاري التحميل...',
      all: 'الكل',
      copy: 'نسخ',
      print: 'طباعة',
      memberFallback: 'عضو',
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
        'أوافق اختيارياً أن تتواصل معي إدارة مجتمع القهوة العراقي على هذا الرقم للعروض والفعاليات. (اختياري – رقمك يبقى سرياً ولا يظهر للأعضاء).',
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
      nextDayLabel: 'اليوم التالي',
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
    market: {
      title: 'سوق معدات القهوة المستعملة',
      subtitle: 'تخضع جميع الإعلانات لمراجعة الإدارة قبل النشر لضمان المصداقية وسلامة التعامل.',
      addListing: 'أضف إعلاناً',
      allGovernorates: 'كل المحافظات',
      emptyTitle: 'لا توجد معدات مستعملة حالياً',
      emptyDesc: 'جرب اختيار جميع المحافظات أو أضف إعلانك الأول.',
      statusPending: 'قيد مراجعة الإدارة',
      statusSold: 'مباع',
      statusRejected: 'مرفوض',
      statusAvailable: 'متاح للبيع',
      signInForPhone: 'سجّل لإظهار الرقم',
      markSold: 'تمييز كـ «مباع»',
      reportListing: 'إبلاغ عن الإعلان',
      formTitleNew: 'إضافة معدة مستعملة للبيع',
      formTitleEdit: 'تعديل الإعلان (سيُعاد لمراجعة الإدارة)',
      itemTitleLabel: 'اسم المعدة *',
      priceLabel: 'السعر (د.ع) *',
      descLabel: 'الوصف وحالة الاستخدام *',
      photosLabel: 'الصور',
      addPhotos: 'إضافة صور',
      submitNew: 'إرسال الإعلان لمراجعة الإدارة',
      submitEdit: 'حفظ وإرسال للمراجعة',
    },
    community: {
      guestGateTitle: 'المجتمع واسأل خبير',
      postsTab: 'المنشورات',
      askTab: 'اسأل خبير',
      composerLabel: 'شارك تجربتك أو كوب اليوم مع المجتمع',
      composerPlaceholder: 'اكتب عن محصول جربته، رسمة لاتيه، أو نصيحة للباريستات...',
      attachPhoto: 'إرفاق صورة',
      removePhoto: 'إزالة الصورة',
      publish: 'نشر',
      emptyPostsTitle: 'لا توجد منشورات بعد',
      emptyPostsDesc: 'كن أول من ينشر في مجتمع القهوة العراقي!',
      likeUnit: 'إعجاب',
      commentUnit: 'تعليق',
      addCommentPlaceholder: 'أضف تعليقاً...',
      certifiedExpert: 'خبير معتمد',
      askHeading: 'اسأل خبراء القهوة المعتمدين في العراق',
      askSubtitle: 'الإجابات في هذا القسم مخصصة للخبراء المعتمدين من إدارة المجتمع لضمان دقة المعلومات الفنية.',
      requestExpert: 'اطلب صفة خبير',
      questionTitleLabel: 'عنوان سؤالك *',
      questionDetailsLabel: 'تفاصيل إضافية (المكينة، الطاحونة، المحصول)',
      sendQuestion: 'إرسال السؤال للخبراء',
      askerLabel: 'السائل:',
      waitingForExpert: 'بانتظار إجابة أحد الخبراء المعتمدين...',
      bestAnswer: 'أفضل إجابة',
      markBestAnswer: 'تحديد كأفضل إجابة',
      editedTag: '(معدّلة)',
      publishAnswer: 'نشر الإجابة',
      expertOnlyNote: '* الإجابة متاحة فقط للخبراء المعتمدين من إدارة المجتمع.',
      answerPlaceholder: 'اكتب إجابتك التخصصية المفصّلة كخبير معتمد (حتى 1500 حرف)...',
      showMoreComments: 'عرض كل التعليقات',
    },
    notifications: {
      title: 'الإشعارات',
      markAllRead: 'تحديد الكل كمقروء',
      emptyTitle: 'لا توجد إشعارات حالياً',
      emptyDesc: 'ستصلك هنا تنبيهات التعليقات وإجابات الخبراء وموافقات الإدارة.',
    },
    consultations: {
      badge: 'استشارات مجتمع القهوة العراقي',
      heading: 'هل تخطط لفتح كافيه مختص في العراق؟',
      subtitle: 'نساعدك في اختيار المكائن والمطاحن، تصميم البار، تسعير القائمة، تدريب الباريستات، وتوريد المحاصيل الطازجة.',
      formTitle: 'تقديم طلب استشارة',
      fullNameLabel: 'الاسم الكامل *',
      phoneLabel: 'رقم الهاتف العراقي *',
      govLabel: 'المحافظة',
      budgetLabel: 'الميزانية التقديرية',
      conceptLabel: 'فكرة المشروع والاحتياجات *',
      conceptPlaceholder: 'اشرح المساحة، الموقع التقريبي، وما تحتاج استشارة فيه...',
      submitBtn: 'إرسال طلب الاستشارة',
      previousRequests: 'طلباتك السابقة',
      statusPending: 'قيد المراجعة',
      statusApproved: 'تم القبول',
      statusClosed: 'مغلق',
    },
    leaderboard: {
      guestGateTitle: 'المتصدرون وتصنيف الباريستات',
      infoPrefix: 'يتم احتساب نقاط المساهمين وتوثيق الإنجازات عبر إدارة المجتمع للترقي من',
      levelsTrack: 'مبتدئ ← متمرس ← محترف ← خبير',
      emptyTitle: 'لا يوجد متصدرون بعد',
      emptyDesc: 'سيظهر الأعضاء هنا حسب نشاطهم ونقاطهم المعتمدة.',
      pointsUnit: 'نقطة',
    },
    passport: {
      title: 'جواز القهوة العراقي',
      subtitle: 'وثّق زياراتك الفعلية للمحامص والكافيهات المختصة عبر الموقع الجغرافي ورمز QR',
      stampsUnit: 'ختم زيارة',
      signInPrompt: 'سجّل دخولك لبدء جمع أختام الزيارات',
      signInAction: 'تسجيل العضوية',
      roasteriesHeading: 'المحامص في العراق',
      cafesHeading: 'الكافيهات في العراق',
      emptyRoasteries: 'لا توجد محامص مسجلة بعد',
      emptyCafes: 'لا توجد كافيهات مسجلة بعد',
      verifiedVisit: 'زيارة مؤكدة',
      visitsUnit: 'زيارة',
      lastVisit: 'آخر زيارة:',
      stampAction: 'اختم زيارتي',
    },
    journal: {
      newEntryTitle: 'تدوينة تذوق جديدة',
      coffeePlaceholder: 'المحصول (مثال: عشار) *',
      roasterPlaceholder: 'اسم المحمصة',
      acidity: 'الحموضة',
      sweetness: 'الحلاوة',
      body: 'القوام',
      notesPlaceholder: 'الإيحاءات، النهاية، وتأثير انخفاض الحرارة...',
      saveBtn: 'حفظ في دفتر التذوق',
      emptyTitle: 'دفتر التذوق فارغ حالياً',
      emptyDesc: 'سجّل ملاحظاتك حول المحاصيل التي تجربها لتبني مرجعك الشخصي.',
    },
    glossary: {
      searchPlaceholder: 'ابحث في قاموس القهوة المختصة...',
      emptyTitle: 'لم نجد مصطلحاً بهذا الاسم',
    },
    templates: {
      exportPdf: 'تحميل PDF بالعربية',
      print: 'طباعة',
    },
    invite: {
      title: 'ادعُ أصدقاءك لمجتمع القهوة العراقي',
      subtitle: 'شارك رابط الدعوة أو رمز QR مع كل باريستا ومحبي القهوة المختصة في محافظتك',
    },
    blocked: {
      title: 'قائمة المستخدمين المحظورين',
      emptyTitle: 'لا يوجد مستخدمون محظورون',
      emptyDesc: 'عند حظر أي مستخدم، سيختفي محتواه فوراً ويمكنك إلغاء الحظر من هنا.',
      unblockBtn: 'إلغاء الحظر',
    },
    privacy: {
      title: 'سياسة الخصوصية وحماية البيانات',
      intro: 'يلتزم «مجتمع القهوة العراقي» بحماية خصوصية جميع الأعضاء من باريستات وهوم باريستا ومحامص وأصحاب كافيهات.',
      s1Title: '1. سرية رقم الهاتف:',
      s1Body: 'رقم هاتف ملفك الشخصي سري، ولا تراه إلا إدارة المجتمع، ولا نشاركه مع الراعي أو أي محمصة أو جهة تجارية. أما رقم التواصل الذي تكتبه في إعلان وظيفة أو بيع أو صفحة نشاطك التجاري فيظهر لمن يرى الإعلان.',
      s2Title: '2. ضوابط الظهور للزوار:',
      s2Body: 'يمكن للزوار تصفح المحامص والمحاصيل والوصفات والكافيهات والمجهّزين وسوق المستعمل والدروس والفعاليات والمسابقات وقاموس القهوة والأدوات، بينما تبقى ملفات الأعضاء والمنشورات والوظائف والنشر والتقييم مخصصة للأعضاء المسجلين فقط.',
      s3Title: '3. الأمان والحظر والإبلاغ:',
      s3Body: 'يمكنك الإبلاغ عن أي محتوى مخالف أو حظر أي مستخدم فوراً لإخفاء كافة منشوراته وتعليقاته وإعلاناته من حسابك.',
      s4Title: '4. الموقع الجغرافي (الأقرب لي):',
      s4Body: 'عند الضغط على زر «الأقرب لي» يُستخدم موقعك محلياً داخل متصفحك فقط لحساب المسافات وعرض أقرب الكافيهات والمجهّزين، ولا يتم حفظه في قاعدة البيانات أو إرساله لأي جهة.',
      s5Title: '5. سجلات الجودة والشفتات لفريق الكافيه:',
      s5Body: 'إذا كنت ضمن فريق كافيه، فإن سجلات الجودة والشفتات والحضور الخاصة بك يراها صاحب الكافيه ومدراؤه وأنت فقط.',
    },
    cafeTeam: {
      barTeamTitle: 'فريق البار',
      manageTeamTitle: 'إدارة الفريق',
      addBaristaButton: 'إضافة باريستا',
      searchMemberPlaceholder: 'ابحث بالاسم أو رقم العضوية (IQC)...',
      roleLabel: 'الدور',
      roleHeadBarista: 'رئيس باريستا',
      roleBarista: 'باريستا',
      roleTrainee: 'متدرب',
      sendInviteButton: 'إرسال الدعوة',
      addMyselfButton: 'إضافة نفسي للفريق',
      pendingInvitesTitle: 'الدعوات المعلّقة',
      activeMembersTitle: 'أعضاء الفريق',
      cancelInviteButton: 'إلغاء الدعوة',
      removeMemberButton: 'إخراج من الفريق',
      confirmRemoveMember: 'هل أنت متأكد من إخراج هذا العضو من الفريق؟',
      declinedBadge: 'رفض الدعوة',
      inviteSentToast: 'تم إرسال الدعوة بنجاح',
      inviteNotificationTitle: 'دعوة للانضمام إلى فريق كافيه',
      acceptButton: 'موافق',
      declineButton: 'رفض',
      acceptPublicNote: 'إذا وافقت، يظهر اسمك وصورتك ودورك للجميع في صفحة الكافيه. وإذا فعّل الكافيه المتابعة، يرى صاحبه ومدراؤه سجلاتك وحضورك فيه.',
      worksAtPrefix: 'يعمل في',
      leaveTeamButton: 'مغادرة الفريق',
      confirmLeaveTeam: 'هل أنت متأكد من مغادرة فريق هذا الكافيه؟',
      allowNewInviteButton: 'السماح بدعوة جديدة',
      inviteInvalidError: 'هذه الدعوة لم تعد صالحة',
      loadError: 'تعذّر تحميل فريق الكافيه',
      emptyOwnerPrompt: 'لم تضف أعضاء فريق البار بعد',
      myInvitesTitle: 'دعوات فرق الكافيهات',
      myWorkplacesTitle: 'أماكن العمل',
      declinedInvitesTitle: 'دعوات مرفوضة',
      memberInviteSuffix: 'يدعوك للانضمام كـ',
      noMemberMatch: 'لم يتم العثور على عضو مطابق',
      alreadyInTeam: 'هذا العضو مضاف أو لديه دعوة حالية',
      actionError: 'تعذّر تنفيذ العملية، حاول مرة ثانية',
      addedMyselfToast: 'تمت إضافتك إلى الفريق',
    },
    cafeFeatures: {
      sectionTitle: 'مميزات الكافيه وساعات الدوام',
      editButton: 'تعديل المميزات والدوام',
      saveButton: 'حفظ المميزات والدوام',
      savedToast: 'تم حفظ مميزات الكافيه بنجاح',
      saveError: 'تعذّر حفظ المميزات، حاول مرة ثانية',
      emptyState: 'لم تُحدد مميزات هذا الكافيه بعد',
      smokingTitle: 'سياسة التدخين',
      smokingUnset: 'غير محدد',
      hoursTitle: 'ساعات الدوام',
      copyToAllDays: 'نسخ الوقت لكل الأيام',
      openNow: 'مفتوح الآن',
      closedNow: 'مغلق الآن',
      open24h: 'مفتوح 24 ساعة',
      closedDay: 'مغلق',
      unsetDay: 'غير محدد',
      customHours: 'أوقات محددة',
      fromLabel: 'من',
      toLabel: 'إلى',
      claimUnclaimedPrompt: 'هل أنت صاحب الكافيه؟ استلم الصفحة وأضف المعلومات',
      searchPlaceholder: 'ابحث باسم الكافيه أو المنطقة أو المحافظة...',
      allFiltersButton: 'كل الفلاتر',
      clearAllButton: 'مسح الكل',
      clearFiltersButton: 'مسح الفلاتر',
      showResultsPrefix: 'عرض',
      showResultsSuffix: 'كافيه',
      noFilterMatches: 'ماكو كافيه مطابق حالياً، بعض الكافيهات لم تحدد مميزاتها بعد',
      quickOpenNow: 'مفتوح الآن',
      quickNoSmoking: 'بدون تدخين',
    },
    cafeMenu: {
      menuButton: 'المنيو',
      qrButton: 'QR المنيو',
      pageTitlePrefix: 'منيو',
      emptyVisitor: 'لم يُضف المنيو بعد',
      addMenuButton: 'أضف المنيو',
      editMenuButton: 'تعديل المنيو',
      loadError: 'تعذّر تحميل المنيو، حاول مرة ثانية',
      searchPlaceholder: 'ابحث في المنيو...',
      allSections: 'الكل',
      soldOutBadge: 'نفد حالياً',
      availableToggle: 'متوفر',
      soldOutToggle: 'نفد',
      previewButton: 'معاينة',
      backToEditButton: 'العودة للتعديل',
      saveButton: 'حفظ المنيو',
      savingButton: 'جارٍ الحفظ...',
      savedToast: 'تم حفظ المنيو بنجاح',
      saveError: 'تعذّر حفظ المنيو، حاول مرة ثانية',
      conflictTitle: 'تغيّر المنيو من جهاز آخر',
      conflictBody: 'تم تعديل هذا المنيو من جهاز آخر بعد فتح المحرر. يمكنك إعادة تحميل النسخة الأحدث أو حفظ نسختك فوقها.',
      conflictReloadButton: 'إعادة تحميل النسخة الأحدث',
      conflictOverwriteButton: 'حفظ نسختي',
      unsavedTitle: 'لديك تعديلات غير محفوظة في المنيو. هل تريد الخروج بدون حفظ؟',
      unsavedStayButton: 'البقاء في المحرر',
      unsavedLeaveButton: 'الخروج بدون حفظ',
      sectionsTitle: 'الأقسام',
      addSectionButton: 'إضافة قسم',
      sectionNamePlaceholder: 'اسم القسم (مثال: قهوة مختصة)',
      itemsTitle: 'المواد',
      addItemButton: 'إضافة مادة',
      itemNamePlaceholder: 'اسم المادة (2–80 حرفاً)',
      itemDescPlaceholder: 'وصف مختصر (اختياري، حتى 200 حرف)',
      itemPricePlaceholder: 'السعر بالدينار العراقي',
      itemPhotoButton: 'إضافة صورة',
      removePhotoButton: 'حذف الصورة',
      qrModalTitle: 'QR المنيو للطباعة',
      qrModalHint: 'اطبع هذا الرمز وضعه على الطاولات لفتح المنيو مباشرة بدون تسجيل دخول. هذا الرمز منفصل عن رمز ختم الزيارة.',
      qrDownloadButton: 'تنزيل صورة للطباعة (PNG)',
      qrDownloadedToast: 'تم تنزيل صورة QR المنيو للطباعة',
      noSearchMatches: 'لا توجد مواد مطابقة لبحثك',
      backToCafeButton: 'العودة لصفحة الكافيه',
      currencySuffix: 'د.ع',
    },
    cafeOps: {
      pageTitle: 'الجودة والشفتات',
      openOpsButton: 'الجودة والشفتات',
      teamOnlyMessage: 'هذه الصفحة خاصة بفريق الكافيه',
      loadError: 'تعذّر تحميل بيانات الجودة والشفتات، حاول مرة ثانية',
      actionError: 'تعذّر تنفيذ العملية، حاول مرة ثانية',
      activateTitle: 'تفعيل الجودة والشفتات للكافيه',
      activateDescription: 'سجلات الافتتاح والإغلاق ومعايرة الإسبريسو وحرارة الثلاجات والشفتات والحضور لفريق البار. أول 3 أشهر مجاناً عند التفعيل.',
      activateButton: 'تفعيل مجاناً لمدة 3 أشهر',
      activatedToast: 'تم تفعيل الجودة والشفتات بنجاح',
      notActivatedForStaff: 'لم يفعّل صاحب الكافيه صفحة الجودة والشفتات بعد',
      trialStatusLabel: 'الفترة المجانية',
      subscribedStatusLabel: 'اشتراك مفعّل',
      reminder14Days: 'اقترب انتهاء الفترة المجانية (أقل من 14 يوماً)',
      reminder3Days: 'تنبيه: متبقي أقل من 3 أيام على انتهاء الفترة المجانية',
      expiredMessage: 'انتهت الفترة المجانية. تواصل مع إدارة المجتمع لتفعيل الاشتراك',
      todayTabLabel: 'اليوم',
      monitorTabLabel: 'المتابعة',
      attendanceCardTitle: 'تسجيل الحضور والانصراف',
      checkInButton: 'تسجيل دخول الشفت',
      checkOutButton: 'تسجيل خروج الشفت',
      checkedInToast: 'تم تسجيل دخول الشفت',
      checkedOutToast: 'تم تسجيل خروج الشفت',
      checkoutCorrectedBadge: 'معدّل من الإدارة',
      attendancePrivacyNote: 'يُسجَّل الوقت فقط، ولا نستخدم موقعك',
      lastApprovedDialInOwn: 'آخر معايرة مسجّلة لك',
      lastApprovedDialInCafe: 'آخر معايرة معتمدة للكافيه',
      myLogsTodayTitle: 'سجلاتي اليوم',
      todayLogsTitle: 'سجلات اليوم',
      notDoneYet: 'لم يُسجَّل بعد',
      recordButton: 'تسجيل',
      incompleteChecklistWarning: 'بعض بنود القائمة غير مكتملة — يمكنك إكمالها أو الحفظ كما هي.',
      submitAnywayButton: 'حفظ رغم النقص',
      fridgeTempAlert: 'تنبيه: درجة حرارة الثلاجة أعلى من 5°م',
      saveLogButton: 'حفظ السجل',
      logSavedToast: 'تم حفظ السجل بنجاح',
      myUpcomingShiftsTitle: 'شفتاتي القادمة',
      noUpcomingShifts: 'لا توجد شفتات مسجلة لك خلال الأيام القادمة',
      myStaffNotesTitle: 'ملاحظات الإدارة لك',
      todaySummaryTitle: 'ملخص اليوم',
      missingLabel: 'لم يُسجَّل اليوم:',
      deletedToast: 'تم الحذف بنجاح',
      weeklyShiftsTitle: 'جدول الشفتات الأسبوعي (السبت – الجمعة)',
      copyPrevWeekButton: 'نسخ جدول الأسبوع السابق',
      noPrevWeekShifts: 'لا توجد شفتات في الأسبوع السابق للنسخ',
      copiedPrevWeekToast: 'تم نسخ جدول الأسبوع السابق',
      shiftSavedToast: 'تمت إضافة الشفت بنجاح',
      attendanceComparisonTitle: 'المجدول مقابل الحضور الفعلي',
      noCheckoutBadge: 'لم يُسجَّل خروج',
      fixCheckoutButton: 'تصحيح وقت الخروج',
      checkoutCorrectedToast: 'تم تصحيح وقت الخروج بنجاح',
      weeklySummaryTitle: 'ملخص الأسبوع لكل عضو',
      staffNotesTitle: 'ملاحظات للفريق',
      staffNoteVisibilityHint: 'العضو يقدر يقرأ هذه الملاحظة',
      noteSavedToast: 'تم حفظ الملاحظة بنجاح',
      exportPrintTitle: 'طباعة وتصدير السجلات',
      exportCsvButton: 'تصدير CSV',
      exportingButton: 'جارٍ التصدير...',
      printButton: 'طباعة',
      refreshButton: 'تحديث',
      refreshError: 'تعذّر تحديث البيانات في الخلفية؛ تُعرض البيانات الحالية.',
      remainingLabel: 'متبقّي',
      dayUnit: 'يوم',
      untilLabel: 'حتى',
      showingLatest500Notice: 'تُعرض أحدث 500 سجل فقط',
      yesterdayCheckInPrefix: 'حضور أمس',
      checkoutExpiredNotice: 'انتهت مدة الانصراف، اطلب من المسؤول تصحيحه',
      doneLabel: 'تم',
      todayLabel: 'اليوم',
      yesterdayLabel: 'أمس',
      nextDayLabel: 'اليوم التالي',
      logOpening: 'الافتتاح',
      logClosing: 'الإغلاق',
      logDialin: 'معايرة الإسبريسو',
      logTempsWater: 'الحرارة والماء',
      logWaste: 'الهدر',
      logCleaningWeekly: 'التنظيف الأسبوعي',
      logCleaningMonthly: 'التنظيف الشهري',
      tasteSour: 'حامض',
      tasteBalanced: 'متوازن',
      tasteBitter: 'مر',
      wasteMilkMl: 'حليب (مل)',
      wasteShotsCount: 'شوتات (عدد)',
      wasteBeansG: 'بن (غرام)',
      wasteOther: 'أخرى',
      grinderLabel: 'الطاحونة',
      gramUnit: 'غ',
      secUnit: 'ث',
      cropPlaceholder: 'المحصول *',
      roasteryPlaceholder: 'المحمصة',
      grinderPlaceholder: 'الطاحونة',
      grindSettingPlaceholder: 'رقم الطحنة',
      dosePlaceholder: 'الجرعة (غرام) *',
      yieldPlaceholder: 'الناتج (غرام) *',
      timeSecPlaceholder: 'الوقت (ثانية) *',
      tempCPlaceholder: 'الحرارة (°م)',
      autoRatioLabel: 'نسبة الاستخلاص المحسوبة تلقائياً:',
      tasteLabel: 'الطعم:',
      approvedDialInCheckbox: 'هذا هو الإعداد المعتمد حالياً',
      fridgeNamePlaceholder: 'اسم الثلاجة',
      fridgeDefaultPrefix: 'ثلاجة',
      milkFridgeDefault: 'ثلاجة الحليب',
      deleteFridgeAria: 'حذف الثلاجة',
      addFridgeButton: 'إضافة ثلاجة',
      tdsLabel: 'قراءة TDS للماء (ppm) — للتسجيل فقط',
      tdsPlaceholder: 'مثال: 95',
      wasteAmountPlaceholder: 'الكمية *',
      wasteReasonPlaceholder: 'السبب (اختياري)',
      optionalNotePlaceholder: 'ملاحظة إضافية (اختياري)...',
      errCompleteName: 'يرجى إكمال اسمك في ملف العضوية أولاً.',
      errCropRequired: 'يرجى إدخال اسم المحصول.',
      errDoseYieldRequired: 'يرجى إدخال الجرعة والناتج بأرقام صحيحة.',
      errTimeRequired: 'يرجى إدخال وقت الاستخلاص بالثواني.',
      errFridgeInvalid: 'يرجى إدخال اسم وحرارة كل ثلاجة بشكل صحيح.',
      errTempOrTdsRequired: 'يرجى إدخال قراءة ثلاجة واحدة على الأقل أو قيمة TDS.',
      errWasteQtyRequired: 'يرجى إدخال الكمية بشكل صحيح.',
      missingItemsCountLabel: 'بنود ناقصة:',
      deleteLogAria: 'حذف السجل',
      prevWeekAria: 'الأسبوع السابق',
      nextWeekAria: 'الأسبوع التالي',
      selectTeamMemberOption: 'اختر عضو الفريق',
      selectMemberOption: 'اختر العضو',
      fromLabel: 'من',
      toLabel: 'إلى',
      overnightShiftHint: 'شفت ممتد بعد منتصف الليل (اليوم التالي)',
      shiftNotePlaceholder: 'ملاحظة الشفت (اختياري)',
      updateShiftButton: 'تحديث الشفت',
      saveShiftButton: 'حفظ الشفت',
      addShiftButton: 'إضافة شفت',
      noScheduledShifts: 'لا توجد شفتات مجدولة',
      editShiftAria: 'تعديل الشفت',
      deleteShiftAria: 'حذف الشفت',
      noAttendanceOrShiftsDay: 'لا توجد شفتات أو تسجيلات حضور لهذا اليوم.',
      lateMinutesPrefix: 'تأخر',
      minuteUnit: 'دقيقة',
      scheduledLabel: 'المجدول:',
      unscheduledLabel: 'غير مجدول',
      actualLabel: 'الفعلي:',
      noCheckInLabel: 'لم يسجل حضور',
      correctedByLabel: 'مصحح بواسطة:',
      managerFallbackLabel: 'المسؤول',
      saveCorrectionButton: 'حفظ التصحيح',
      noActiveTeamMembers: 'لا يوجد أعضاء فعّالون في فريق الكافيه حالياً.',
      logsCountLabel: 'السجلات:',
      attendanceCountLabel: 'الحضور:',
      lateCountLabel: 'التأخير:',
      staffNotePlaceholder: 'اكتب ملاحظة للعضو...',
      addNoteButton: 'إضافة الملاحظة',
      noStaffNotes: 'لا توجد ملاحظات مسجلة بعد.',
      deleteNoteAria: 'حذف الملاحظة',
      errSelectActiveMember: 'اختر عضواً من الفريق الفعّال أولاً.',
      errInvalidShiftRange: 'يرجى إدخال وقت بداية ونهاية مختلفين بصيغة HH:MM.',
      errInvalidTimeFormat: 'صيغة الوقت غير صالحة (HH:MM).',
      errCheckoutBeforeIn: 'وقت الانصراف يجب أن يكون بعد وقت الحضور.',
      errCheckoutAfter24h: 'وقت الانصراف لا يمكن أن يتجاوز 24 ساعة من الحضور.',
      errCheckoutInFuture: 'لا يمكن تسجيل وقت انصراف في المستقبل.',
      errStaffNoteInvalid: 'اختر العضو واكتب ملاحظة لا تقل عن حرفين.',
      errExportInvalidDates: 'يرجى اختيار تاريخي البداية والنهاية بشكل صحيح.',
      errExportInvertedRange: 'تاريخ البداية يجب أن يكون قبل أو مساوياً لتاريخ النهاية.',
      errExportExceeds92Days: 'الحد الأقصى للتصدير هو 92 يوماً لكل ملف.',
    },
  },
  ku: {
    appName: 'کۆمەڵگای قاوەی عێراقی',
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
      favorites: 'دڵخوازەکانم',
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
      loadMore: 'پیشاندانی زیاتر',
      loadingMore: 'چاوەڕوانبە...',
      all: 'هەموو',
      copy: 'کۆپیکردن',
      print: 'چاپکردن',
      memberFallback: 'ئەندام',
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
        'بە ئارەزوومەندانە ڕازیم بەڕێوەبەرایەتی کۆمەڵگای قاوەی عێراقی لەسەر ئەم ژمارەیە پەیوەندیم پێوە بکات بۆ ئۆفەر و بۆنەکان. (ئارەزوومەندانەیە – ژمارەکەت نهێنی دەمێنێتەوە و بۆ ئەندامان دەرناکەوێت).',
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
      nextDayLabel: 'ڕۆژی دواتر',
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
    market: {
      title: 'بازاڕی ئامێرە بەکارهاتووەکانی قاوە',
      subtitle: 'هەموو ڕیکلامەکان پێش بڵاوکردنەوە لەلایەن بەڕێوەبەرەوە پێداچوونەوەیان بۆ دەکرێت.',
      addListing: 'زیادکردنی ڕیکلام',
      allGovernorates: 'هەموو پارێزگاکان',
      emptyTitle: 'لە ئێستادا هیچ ئامێرێکی بەکارهاتوو نییە',
      emptyDesc: 'هەموو پارێزگاکان هەڵبژێرە یان یەکەم ڕیکلامت زیاد بکە.',
      statusPending: 'لە ژێر پێداچوونەوەدایە',
      statusSold: 'فرۆشرا',
      statusRejected: 'ڕەتکرایەوە',
      statusAvailable: 'بەردەستە بۆ فرۆشتن',
      signInForPhone: 'بچۆ ژوورەوە بۆ بینینی ژمارە',
      markSold: 'دیاریکردن وەک «فرۆشرا»',
      reportListing: 'سکاڵا لەسەر ڕیکلام',
      formTitleNew: 'زیادکردنی ئامێری بەکارهاتوو بۆ فرۆشتن',
      formTitleEdit: 'دەستکاریکردنی ڕیکلام (دووبارە پێداچوونەوەی بۆ دەکرێت)',
      itemTitleLabel: 'ناوی ئامێر *',
      priceLabel: 'نرخ (د.ع) *',
      descLabel: 'وەسف و دۆخی بەکارهێنان *',
      photosLabel: 'وێنەکان',
      addPhotos: 'زیادکردنی وێنە',
      submitNew: 'ناردنی ڕیکلام بۆ پێداچوونەوە',
      submitEdit: 'پاشەکەوتکردن و ناردن بۆ پێداچوونەوە',
    },
    community: {
      guestGateTitle: 'کۆمەڵگا و پرسیار لە شارەزا',
      postsTab: 'بڵاوکراوەکان',
      askTab: 'پرسیار لە شارەزا',
      composerLabel: 'ئەزموون یان کوپی ئەمڕۆت لەگەڵ کۆمەڵگا هاوبەش بکە',
      composerPlaceholder: 'لەسەر قاوەیەک، وێنەی لاتی ئارت، یان ئامۆژگارییەک بنووسە...',
      attachPhoto: 'هاوپێچکردنی وێنە',
      removePhoto: 'لابردنی وێنە',
      publish: 'بڵاوکردنەوە',
      emptyPostsTitle: 'تا ئێستا هیچ بڵاوکراوەیەک نییە',
      emptyPostsDesc: 'ببە بە یەکەم کەس کە لە کۆمەڵگای قاوەی عێراقی بڵاودەکاتەوە!',
      likeUnit: 'بەدڵبوون',
      commentUnit: 'لێدوان',
      addCommentPlaceholder: 'لێدوانێک زیاد بکە...',
      certifiedExpert: 'شارەزای پەسەندکراو',
      askHeading: 'پرسیار لە شارەزایانی پەسەندکراوی قاوە لە عێراق بکە',
      askSubtitle: 'وەڵامەکان لێرە تەنها بۆ شارەزایانی پەسەندکراون بۆ دڵنیابوون لە وردیی زانیارییەکان.',
      requestExpert: 'داوای نازناوی شارەزا',
      questionTitleLabel: 'ناونیشانی پرسیارەکەت *',
      questionDetailsLabel: 'وردەکاری زیادە (ئامێر، ئاش، قاوە)',
      sendQuestion: 'ناردنی پرسیار بۆ شارەزایان',
      askerLabel: 'پرسیارکەر:',
      waitingForExpert: 'چاوەڕوانی وەڵامی شارەزایەکی پەسەندکراو...',
      bestAnswer: 'باشترین وەڵام',
      markBestAnswer: 'دیاریکردن وەک باشترین وەڵام',
      editedTag: '(دەستکاریکراو)',
      publishAnswer: 'بڵاوکردنەوەی وەڵام',
      expertOnlyNote: '* وەڵامدانەوە تەنها بۆ شارەزایانی پەسەندکراوە.',
      answerPlaceholder: 'وەڵامی پسپۆڕیت بنووسە (تا ١٥٠٠ پیت)...',
      showMoreComments: 'پیشاندانی هەموو لێدوانەکان',
    },
    notifications: {
      title: 'ئاگادارکردنەوەکان',
      markAllRead: 'هەمووی وەک خوێندراوە دیاری بکە',
      emptyTitle: 'لە ئێستادا هیچ ئاگادارکردنەوەیەک نییە',
      emptyDesc: 'ئاگادارکردنەوەی لێدوانەکان و وەڵامی شارەزایان لێرە دەردەکەون.',
    },
    consultations: {
      badge: 'ڕاوێژکاری کۆمەڵگای قاوەی عێراقی',
      heading: 'پلانت هەیە کافێیەکی قاوەی تایبەت لە عێراق بکەیتەوە؟',
      subtitle: 'یارمەتیت دەدەین لە هەڵبژاردنی ئامێر و ئاش، دیزاینی بار، نرخاندنی مینیو، ڕاهێنانی باریستاکان و دابینکردنی قاوەی تازە.',
      formTitle: 'پێشکەشکردنی داواکاری ڕاوێژکاری',
      fullNameLabel: 'ناوی تەواو *',
      phoneLabel: 'ژمارەی مۆبایلی عێراقی *',
      govLabel: 'پارێزگا',
      budgetLabel: 'بودجەی خەمڵێنراو',
      conceptLabel: 'بیرۆکەی پڕۆژە و پێداویستییەکان *',
      conceptPlaceholder: 'ڕووبەر، شوێن و ئەوەی پێویستت بە ڕاوێژکارییە ڕوون بکەرەوە...',
      submitBtn: 'ناردنی داواکاری ڕاوێژکاری',
      previousRequests: 'داواکارییەکانی پێشووت',
      statusPending: 'لە ژێر پێداچوونەوەدایە',
      statusApproved: 'پەسەندکرا',
      statusClosed: 'داخرا',
    },
    leaderboard: {
      guestGateTitle: 'پێشەنگەکان و پلەبەندی باریستاکان',
      infoPrefix: 'خاڵەکانی بەشداربووان لەلایەن بەڕێوەبەرایەتی کۆمەڵگاوە هەژمار دەکرێن بۆ بەرزبوونەوە لە',
      levelsTrack: 'سەرەتایی ← شارەزا ← پیشەگەر ← پسپۆڕ',
      emptyTitle: 'تا ئێستا هیچ پێشەنگێک نییە',
      emptyDesc: 'ئەندامان بەپێی چالاکی و خاڵەکانیان لێرە دەردەکەون.',
      pointsUnit: 'خاڵ',
    },
    passport: {
      title: 'پاسپۆرتی قاوەی عێراقی',
      subtitle: 'سەردانە ڕاستەقینەکانت بۆ برژاندنگە و کافێ تایبەتەکان بە شوێنی جوگرافی و کۆدی QR تۆمار بکە',
      stampsUnit: 'مۆری سەردان',
      signInPrompt: 'بچۆ ژوورەوە بۆ کۆکردنەوەی مۆری سەردانەکان',
      signInAction: 'تۆمارکردنی ئەندامێتی',
      roasteriesHeading: 'برژاندنگەکان لە عێراق',
      cafesHeading: 'کافێکان لە عێراق',
      emptyRoasteries: 'تا ئێستا هیچ برژاندنگەیەک تۆمار نەکراوە',
      emptyCafes: 'تا ئێستا هیچ کافێیەک تۆمار نەکراوە',
      verifiedVisit: 'سەردانی پشتڕاستکراو',
      visitsUnit: 'سەردان',
      lastVisit: 'دوایین سەردان:',
      stampAction: 'مۆرکردنی سەردان',
    },
    journal: {
      newEntryTitle: 'تۆماری نوێی تامکردن',
      coffeePlaceholder: 'ناوی قاوە *',
      roasterPlaceholder: 'ناوی برژاندنگە',
      acidity: 'ترشی',
      sweetness: 'شیرینی',
      body: 'قەبارە',
      notesPlaceholder: 'تامەکان، کۆتایی و کاریگەری ساردبوونەوە...',
      saveBtn: 'پاشەکەوتکردن لە دەفتەری تامکردن',
      emptyTitle: 'دەفتەری تامکردن لە ئێستادا بەتاڵە',
      emptyDesc: 'تێبینییەکانت لەسەر ئەو قاوانەی تاقیان دەکەیتەوە تۆمار بکە.',
    },
    glossary: {
      searchPlaceholder: 'گەڕان لە فەرهەنگی قاوەی تایبەتدا...',
      emptyTitle: 'هیچ زاراوەیەک بەم ناوە نەدۆزرایەوە',
    },
    templates: {
      exportPdf: 'داگرتنی PDF',
      print: 'چاپکردن',
    },
    invite: {
      title: 'هاوڕێکانت بانگهێشت بکە بۆ کۆمەڵگای قاوەی عێراقی',
      subtitle: 'بەستەری بانگهێشت یان کۆدی QR لەگەڵ هەموو باریستا و قاوەدۆستانی پارێزگاکەت هاوبەش بکە',
    },
    blocked: {
      title: 'لیستی بەکارهێنەرە بلۆککراوەکان',
      emptyTitle: 'هیچ بەکارهێنەرێکی بلۆککراو نییە',
      emptyDesc: 'کەسێک بلۆک بکەیت ناوەڕۆکەکەی دەشاردرێتەوە و دەتوانیت لێرەوە بلۆکەکەی لاببەیت.',
      unblockBtn: 'لابردنی بلۆک',
    },
    privacy: {
      title: 'سیاسەتی تایبەتمەندی و پاراستنی داتا',
      intro: '«کۆمەڵگای قاوەی عێراقی» پابەندە بە پاراستنی تایبەتمەندی هەموو ئەندامان.',
      s1Title: '١. نهێنیبوونی ژمارەی مۆبایل:',
      s1Body: 'ژمارەی مۆبایلی پڕۆفایلەکەت نهێنییە و تەنها بەڕێوەبەرایەتی کۆمەڵگا دەیبینێت، و لەگەڵ سپۆنسەر یان هیچ برژاندنگە یان لایەنێکی بازرگانی هاوبەشی ناکەین. ژمارەی پەیوەندی ناو ڕیکلامی کار یان فرۆشتن بۆ بینەرانی ڕیکلامەکە دەردەکەوێت.',
      s2Title: '٢. سنوورەکانی میوانان:',
      s2Body: 'میوانان دەتوانن برژاندنگەکان، قاوەکان، ڕێچکەکان، کافێکان، دابینکەران، بازاڕی بەکارهاتوو، وانەکان، بۆنەکان، پێشبڕکێکان، فەرهەنگ و ئامرازەکان ببینن، بەڵام بڵاوکراوە و کار و هەڵسەنگاندن تایبەتن بە ئەندامان.',
      s3Title: '٣. ئاسایش و بلۆک و سکاڵا:',
      s3Body: 'دەتوانیت سکاڵا لەسەر هەر ناوەڕۆکێکی نەشیاو بکەیت یان هەر بەکارهێنەرێک بلۆک بکەیت.',
      s4Title: '٤. شوێنی جوگرافی (نزیکترین لە منەوە):',
      s4Body: 'کاتی داگرتنی «نزیکترین لە منەوە»، شوێنەکەت تەنها لە ناو وێبگەڕەکەت بەکاردێت بۆ هەژمارکردنی دووری و لە بنکەدراوە پاشەکەوت ناکرێت.',
      s5Title: '٥. تۆمارەکانی کوالێتی و شەفتەکانی تیمی کافێ:',
      s5Body: 'ئەگەر لە تیمی کافێیەک بیت، تۆمارەکانی کوالێتی و شەفت و ئامادەبوونت تەنها لەلایەن خاوەنی کافێکە و بەڕێوەبەرەکانی و خۆتەوە دەبینرێن.',
    },
    cafeTeam: {
      barTeamTitle: 'تیمی بار',
      manageTeamTitle: 'بەڕێوەبردنی تیم',
      addBaristaButton: 'زیادکردنی باریستا',
      searchMemberPlaceholder: 'گەڕان بە ناو یان ژمارەی ئەندامێتی (IQC)...',
      roleLabel: 'ڕۆڵ',
      roleHeadBarista: 'سەرۆکی باریستا',
      roleBarista: 'باریستا',
      roleTrainee: 'ڕاهێنراو',
      sendInviteButton: 'ناردنی بانگهێشت',
      addMyselfButton: 'زیادکردنی خۆم بۆ تیمەکە',
      pendingInvitesTitle: 'بانگهێشتە چاوەڕوانکراوەکان',
      activeMembersTitle: 'ئەندامانی تیم',
      cancelInviteButton: 'هەڵوەشاندنەوەی بانگهێشت',
      removeMemberButton: 'دەرکردن لە تیم',
      confirmRemoveMember: 'دڵنیایت لە دەرکردنی ئەم ئەندامە لە تیمەکە؟',
      declinedBadge: 'بانگهێشتەکەی ڕەتکردەوە',
      inviteSentToast: 'بانگهێشتەکە بە سەرکەوتوویی نێردرا',
      inviteNotificationTitle: 'بانگهێشت بۆ پەیوەندیکردن بە تیمی کافێ',
      acceptButton: 'ڕازیم',
      declineButton: 'ڕەتکردنەوە',
      acceptPublicNote: 'ئەگەر ڕازی بیت، ناو و وێنە و ڕۆڵەکەت بۆ هەمووان لە پەڕەی کافێکە دەردەکەوێت. ئەگەر کافێکە چاودێری چالاک بکات، خاوەنەکەی و بەڕێوەبەرەکانی تۆمار و ئامادەبوونت تێدا دەبینن.',
      worksAtPrefix: 'کار دەکات لە',
      leaveTeamButton: 'جێهێشتنی تیم',
      confirmLeaveTeam: 'دڵنیایت لە جێهێشتنی تیمی ئەم کافێیە؟',
      allowNewInviteButton: 'ڕێگەدان بە بانگهێشتی نوێ',
      inviteInvalidError: 'ئەم بانگهێشتە چیتر کارا نییە',
      loadError: 'نەتوانرا تیمی کافێکە باربکرێت',
      emptyOwnerPrompt: 'تا ئێستا ئەندامانی تیمی بارت زیاد نەکردووە',
      myInvitesTitle: 'بانگهێشتەکانی تیمی کافێکان',
      myWorkplacesTitle: 'شوێنەکانی کار',
      declinedInvitesTitle: 'بانگهێشتە ڕەتکراوەکان',
      memberInviteSuffix: 'بانگهێشتت دەکات وەک',
      noMemberMatch: 'هیچ ئەندامێکی گونجاو نەدۆزرایەوە',
      alreadyInTeam: 'ئەم ئەندامە پێشتر زیادکراوە یان بانگهێشتی هەیە',
      actionError: 'نەتوانرا کردارەکە جێبەجێ بکرێت، دووبارە هەوڵبدەوە',
      addedMyselfToast: 'بە سەرکەوتوویی زیادکرای بۆ تیمەکە',
    },
    cafeFeatures: {
      sectionTitle: 'تایبەتمەندییەکانی کافێ و کاتی کارکردن',
      editButton: 'دەستکاریکردنی تایبەتمەندی و کات',
      saveButton: 'پاشەکەوتکردن',
      savedToast: 'تایبەتمەندییەکانی کافێ پاشەکەوت کران',
      saveError: 'نەتوانرا تایبەتمەندییەکان پاشەکەوت بکرێن',
      emptyState: 'تا ئێستا تایبەتمەندییەکانی ئەم کافێیە دیاری نەکراون',
      smokingTitle: 'سیاسەتی جگەرەکێشان',
      smokingUnset: 'دیاری نەکراوە',
      hoursTitle: 'کاتی کارکردن',
      copyToAllDays: 'کۆپیکردنی کات بۆ هەموو ڕۆژەکان',
      openNow: 'ئێستا کراوەیە',
      closedNow: 'ئێستا داخراوە',
      open24h: '٢٤ کاتژمێر کراوەیە',
      closedDay: 'داخراوە',
      unsetDay: 'دیاری نەکراوە',
      customHours: 'کاتی دیاریکراو',
      fromLabel: 'لە',
      toLabel: 'تا',
      claimUnclaimedPrompt: 'خاوەنی ئەم کافێیەیت؟ پەڕەکە وەربگرە و زانیارییەکان زیاد بکە',
      searchPlaceholder: 'گەڕان بە ناوی کافێ یان گەڕەک یان پارێزگا...',
      allFiltersButton: 'هەموو فلتەرەکان',
      clearAllButton: 'سڕینەوەی هەمووی',
      clearFiltersButton: 'سڕینەوەی فلتەرەکان',
      showResultsPrefix: 'پیشاندانی',
      showResultsSuffix: 'کافێ',
      noFilterMatches: 'هیچ کافێیەکی گونجاو نییە ئێستا، هەندێک کافێ هێشتا تایبەتمەندییەکانیان دیاری نەکردووە',
      quickOpenNow: 'ئێستا کراوەیە',
      quickNoSmoking: 'بێ جگەرەکێشان',
    },
    cafeMenu: {
      menuButton: 'مینیو',
      qrButton: 'QR مینیو',
      pageTitlePrefix: 'مینیوی',
      emptyVisitor: 'مینیو هێشتا زیاد نەکراوە',
      addMenuButton: 'زیادکردنی مینیو',
      editMenuButton: 'دەستکاریکردنی مینیو',
      loadError: 'نەتوانرا مینیو باربکرێت، دووبارە هەوڵبدەوە',
      searchPlaceholder: 'گەڕان لە مینیو...',
      allSections: 'هەمووی',
      soldOutBadge: 'تەواوبووە',
      availableToggle: 'بەردەستە',
      soldOutToggle: 'تەواوبووە',
      previewButton: 'پێشبینین',
      backToEditButton: 'گەڕانەوە بۆ دەستکاری',
      saveButton: 'پاشەکەوتکردنی مینیو',
      savingButton: 'پاشەکەوت دەکرێت...',
      savedToast: 'مینیو بە سەرکەوتوویی پاشەکەوت کرا',
      saveError: 'نەتوانرا مینیو پاشەکەوت بکرێت، دووبارە هەوڵبدەوە',
      conflictTitle: 'مینیو لە ئامێرێکی ترەوە گۆڕدراوە',
      conflictBody: 'ئەم مینیوە دوای کردنەوەی دەستکاریکەر لە ئامێرێکی ترەوە دەستکاری کراوە. دەتوانیت نوێترین وەشان باربکەیتەوە یان وەشانی خۆت پاشەکەوت بکەیت.',
      conflictReloadButton: 'بارکردنەوەی نوێترین وەشان',
      conflictOverwriteButton: 'پاشەکەوتکردنی وەشانەکەم',
      unsavedTitle: 'دەستکاری پاشەکەوتنەکراوت هەیە. دڵنیایت لە دەرچوون بێ پاشەکەوت؟',
      unsavedStayButton: 'مانەوە',
      unsavedLeaveButton: 'دەرچوون بێ پاشەکەوت',
      sectionsTitle: 'بەشەکان',
      addSectionButton: 'زیادکردنی بەش',
      sectionNamePlaceholder: 'ناوی بەش (نموونە: قاوەی تایبەت)',
      itemsTitle: 'بابەتەکان',
      addItemButton: 'زیادکردنی بابەت',
      itemNamePlaceholder: 'ناوی بابەت (٢–٨٠ پیت)',
      itemDescPlaceholder: 'وەسفی کورت (ئارەزوومەندانە، تا ٢٠٠ پیت)',
      itemPricePlaceholder: 'نرخ بە دیناری عێراقی',
      itemPhotoButton: 'زیادکردنی وێنە',
      removePhotoButton: 'سڕینەوەی وێنە',
      qrModalTitle: 'QR مینیو بۆ چاپکردن',
      qrModalHint: 'ئەم کۆدە چاپ بکە و لەسەر مێزەکان دایبنێ بۆ کردنەوەی مینیو بێ چوونەژوورەوە. ئەم کۆدە جیاوازە لە کۆدی مۆری سەردان.',
      qrDownloadButton: 'داگرتنی وێنە بۆ چاپکردن (PNG)',
      qrDownloadedToast: 'وێنەی QR مینیو داگیرا',
      noSearchMatches: 'هیچ بابەتێکی گونجاو نەدۆزرایەوە',
      backToCafeButton: 'گەڕانەوە بۆ پەڕەی کافێ',
      currencySuffix: 'د.ع',
    },
    cafeOps: {
      pageTitle: 'کوالێتی و شەفتەکان',
      openOpsButton: 'کوالێتی و شەفتەکان',
      teamOnlyMessage: 'ئەم پەڕەیە تەنها تایبەتە بە تیمی کافێکە',
      loadError: 'نەتوانرا داتای کوالێتی و شەفتەکان باربکرێت، دووبارە هەوڵبدەوە',
      actionError: 'نەتوانرا کردارەکە جێبەجێ بکرێت، دووبارە هەوڵبدەوە',
      activateTitle: 'چالاککردنی کوالێتی و شەفتەکان بۆ کافێکە',
      activateDescription: 'تۆمارەکانی کردنەوە و داخستن، ڕێکخستنی ئێسپرێسۆ، پلەی گەرمی ساردکەرەوە، شەفت و ئامادەبوون بۆ تیمی بار. ٣ مانگی یەکەم بەخۆڕاییە.',
      activateButton: 'چالاککردنی بەخۆڕایی بۆ ٣ مانگ',
      activatedToast: 'کوالێتی و شەفتەکان بە سەرکەوتوویی چالاک کرا',
      notActivatedForStaff: 'خاوەنی کافێکە هێشتا پەڕەی کوالێتی و شەفتەکانی چالاک نەکردووە',
      trialStatusLabel: 'ماوەی خۆڕایی',
      subscribedStatusLabel: 'بەشداریکردن چالاکە',
      reminder14Days: 'ماوەی خۆڕایی نزیکەی کۆتایی هاتنە (کەمتر لە ١٤ ڕۆژ)',
      reminder3Days: 'ئاگاداری: کەمتر لە ٣ ڕۆژ ماوە لە ماوەی خۆڕایی',
      expiredMessage: 'ماوەی خۆڕایی تەواو بوو. پەیوەندی بە بەڕێوەبەرایەتی کۆمەڵگا بکە بۆ چالاککردنی بەشداریکردن',
      todayTabLabel: 'ئەمڕۆ',
      monitorTabLabel: 'چاودێری',
      attendanceCardTitle: 'تۆمارکردنی هاتن و چوون',
      checkInButton: 'تۆمارکردنی چوونەژوورەوەی شەفت',
      checkOutButton: 'تۆمارکردنی دەرچوونی شەفت',
      checkedInToast: 'چوونەژوورەوەی شەفت تۆمار کرا',
      checkedOutToast: 'دەرچوونی شەفت تۆمار کرا',
      checkoutCorrectedBadge: 'لەلایەن بەڕێوەبەرەوە چاککراوە',
      attendancePrivacyNote: 'تەنها کات تۆمار دەکرێت و شوێنت بەکارناهێنین',
      lastApprovedDialInOwn: 'دوا ڕێکخستنی تۆمارکراوی تۆ',
      lastApprovedDialInCafe: 'دوا ڕێکخستنی پەسەندکراوی کافێکە',
      myLogsTodayTitle: 'تۆمارەکانم ئەمڕۆ',
      todayLogsTitle: 'تۆمارەکانی ئەمڕۆ',
      notDoneYet: 'هێشتا تۆمار نەکراوە',
      recordButton: 'تۆمارکردن',
      incompleteChecklistWarning: 'هەندێک بڕگەی لیستەکە تەواو نەکراون — دەتوانیت تەواویان بکەیت یان وەک خۆی پاشەکەوتی بکەیت.',
      submitAnywayButton: 'پاشەکەوتکردن لەگەڵ کەموکوڕی',
      fridgeTempAlert: 'ئاگاداری: پلەی گەرمی ساردکەرەوە لە 5°C بەرزترە',
      saveLogButton: 'پاشەکەوتکردنی تۆمار',
      logSavedToast: 'تۆمارەکە بە سەرکەوتوویی پاشەکەوت کرا',
      myUpcomingShiftsTitle: 'شەفتە داهاتووەکانم',
      noUpcomingShifts: 'هیچ شەفتێک بۆ تۆ لە ڕۆژانی داهاتوودا تۆمار نەکراوە',
      myStaffNotesTitle: 'تێبینییەکانی بەڕێوەبەر بۆ تۆ',
      todaySummaryTitle: 'کورتەی ئەمڕۆ',
      missingLabel: 'ئەمڕۆ تۆمار نەکراوە:',
      deletedToast: 'بە سەرکەوتوویی سڕایەوە',
      weeklyShiftsTitle: 'خشتەی شەفتی هەفتانە (شەممە – هەینی)',
      copyPrevWeekButton: 'کۆپیکردنی هەفتەی پێشوو',
      noPrevWeekShifts: 'هیچ شەفتێک لە هەفتەی پێشوودا نییە بۆ کۆپیکردن',
      copiedPrevWeekToast: 'خشتەی هەفتەی پێشوو کۆپی کرا',
      shiftSavedToast: 'شەفتەکە بە سەرکەوتوویی زیاد کرا',
      attendanceComparisonTitle: 'خشتەکراو بەرامبەر ئامادەبوونی ڕاستەقینە',
      noCheckoutBadge: 'دەرچوون تۆمار نەکراوە',
      fixCheckoutButton: 'چاککردنی کاتی دەرچوون',
      checkoutCorrectedToast: 'کاتی دەرچوون بە سەرکەوتوویی چاک کرا',
      weeklySummaryTitle: 'کورتەی هەفتە بۆ هەر ئەندامێک',
      staffNotesTitle: 'تێبینییەکان بۆ تیم',
      staffNoteVisibilityHint: 'ئەندامەکە دەتوانێت ئەم تێبینییە بخوێنێتەوە',
      noteSavedToast: 'تێبینییەکە بە سەرکەوتوویی پاشەکەوت کرا',
      exportPrintTitle: 'چاپکردن و دەرهێنانی تۆمارەکان',
      exportCsvButton: 'دەرهێنانی CSV',
      exportingButton: 'دەرهێنان...',
      printButton: 'چاپکردن',
      refreshButton: 'نوێکردنەوە',
      refreshError: 'نەتوانرا داتاکان لە پاشبنەمادا نوێ بکرێنەوە؛ داتای ئێستا پیشان دەدرێت.',
      remainingLabel: 'ماوە',
      dayUnit: 'ڕۆژ',
      untilLabel: 'هەتا',
      showingLatest500Notice: 'تەنها ٥٠٠ نوێترین تۆمار پیشان دەدرێت',
      yesterdayCheckInPrefix: 'هاتنی دوێنێ',
      checkoutExpiredNotice: 'ماوەی دەرچوون تەواو بوو، داوا لە بەڕێوەبەر بکە چاکی بکات',
      doneLabel: 'تەواو بوو',
      todayLabel: 'ئەمڕۆ',
      yesterdayLabel: 'دوێنێ',
      nextDayLabel: 'ڕۆژی دواتر',
      logOpening: 'کردنەوە',
      logClosing: 'داخستن',
      logDialin: 'ڕێکخستنی ئێسپرێسۆ',
      logTempsWater: 'پلەی گەرمی و ئاو',
      logWaste: 'بەفیڕۆچوون',
      logCleaningWeekly: 'پاککردنەوەی هەفتانە',
      logCleaningMonthly: 'پاککردنەوەی مانگانە',
      tasteSour: 'ترش',
      tasteBalanced: 'هاوسەنگ',
      tasteBitter: 'تاڵ',
      wasteMilkMl: 'شیر (مل)',
      wasteShotsCount: 'شۆت (ژمارە)',
      wasteBeansG: 'قاوە (گرام)',
      wasteOther: 'هی تر',
      grinderLabel: 'ئاش',
      gramUnit: 'گ',
      secUnit: 'چ',
      cropPlaceholder: 'بەرهەم *',
      roasteryPlaceholder: 'برژاندنگە',
      grinderPlaceholder: 'ئاش',
      grindSettingPlaceholder: 'ژمارەی هاڕین',
      dosePlaceholder: 'بڕی قاوە (گرام) *',
      yieldPlaceholder: 'دەرهێنان (گرام) *',
      timeSecPlaceholder: 'کات (چرکە) *',
      tempCPlaceholder: 'پلەی گەرمی (°C)',
      autoRatioLabel: 'ڕێژەی دەرهێنانی خۆکار:',
      tasteLabel: 'تام:',
      approvedDialInCheckbox: 'ئەمە ڕێکخستنی پەسەندکراوی ئێستایە',
      fridgeNamePlaceholder: 'ناوی ساردکەرەوە',
      fridgeDefaultPrefix: 'ساردکەرەوە',
      milkFridgeDefault: 'ساردکەرەوەی شیر',
      deleteFridgeAria: 'سڕینەوەی ساردکەرەوە',
      addFridgeButton: 'زیادکردنی ساردکەرەوە',
      tdsLabel: 'خوێندنەوەی TDS ی ئاو (ppm) — تەنها بۆ تۆمارکردن',
      tdsPlaceholder: 'نموونە: 95',
      wasteAmountPlaceholder: 'بڕ *',
      wasteReasonPlaceholder: 'هۆکار (ئارەزوومەندانە)',
      optionalNotePlaceholder: 'تێبینی زیادە (ئارەزوومەندانە)...',
      errCompleteName: 'تکایە سەرەتا ناوت لە پڕۆفایلی ئەندامێتی تەواو بکە.',
      errCropRequired: 'تکایە ناوی بەرهەم بنووسە.',
      errDoseYieldRequired: 'تکایە بڕی قاوە و دەرهێنان بە ژمارەی دروست بنووسە.',
      errTimeRequired: 'تکایە کاتی دەرهێنان بە چرکە بنووسە.',
      errFridgeInvalid: 'تکایە ناو و پلەی گەرمی هەر ساردکەرەوەیەک بە دروستی بنووسە.',
      errTempOrTdsRequired: 'تکایە لانیکەم پلەی ساردکەرەوەیەک یان بەهای TDS بنووسە.',
      errWasteQtyRequired: 'تکایە بڕەکە بە دروستی بنووسە.',
      missingItemsCountLabel: 'بڕگە ناتەواوەکان:',
      deleteLogAria: 'سڕینەوەی تۆمار',
      prevWeekAria: 'هەفتەی پێشوو',
      nextWeekAria: 'هەفتەی داهاتوو',
      selectTeamMemberOption: 'ئەندامی تیم هەڵبژێرە',
      selectMemberOption: 'ئەندام هەڵبژێرە',
      fromLabel: 'لە',
      toLabel: 'بۆ',
      overnightShiftHint: 'شەفتێکە دوای نیوەشەو درێژ دەبێتەوە (ڕۆژی دواتر)',
      shiftNotePlaceholder: 'تێبینی شەفت (ئارەزوومەندانە)',
      updateShiftButton: 'نوێکردنەوەی شەفت',
      saveShiftButton: 'پاشەکەوتکردنی شەفت',
      addShiftButton: 'زیادکردنی شەفت',
      noScheduledShifts: 'هیچ شەفتێکی خشتەکراو نییە',
      editShiftAria: 'دەستکاریکردنی شەفت',
      deleteShiftAria: 'سڕینەوەی شەفت',
      noAttendanceOrShiftsDay: 'هیچ شەفت یان تۆماری هاتن بۆ ئەمڕۆ نییە.',
      lateMinutesPrefix: 'دواکەوتن',
      minuteUnit: 'خولەک',
      scheduledLabel: 'خشتەکراو:',
      unscheduledLabel: 'خشتەنەکراو',
      actualLabel: 'ڕاستەقینە:',
      noCheckInLabel: 'هاتن تۆمار نەکراوە',
      correctedByLabel: 'چاککراوە لەلایەن:',
      managerFallbackLabel: 'بەڕێوەبەر',
      saveCorrectionButton: 'پاشەکەوتکردنی چاککردن',
      noActiveTeamMembers: 'لە ئێستادا هیچ ئەندامێکی چالاک لە تیمی کافێکەدا نییە.',
      logsCountLabel: 'تۆمارەکان:',
      attendanceCountLabel: 'ئامادەبوون:',
      lateCountLabel: 'دواکەوتن:',
      staffNotePlaceholder: 'تێبینییەک بۆ ئەندام بنووسە...',
      addNoteButton: 'زیادکردنی تێبینی',
      noStaffNotes: 'هێشتا هیچ تێبینییەک تۆمار نەکراوە.',
      deleteNoteAria: 'سڕینەوەی تێبینی',
      errSelectActiveMember: 'سەرەتا ئەندامێک لە تیمی چالاک هەڵبژێرە.',
      errInvalidShiftRange: 'تکایە کاتی دەستپێک و کۆتایی جیاواز بە شێوەی HH:MM بنووسە.',
      errInvalidTimeFormat: 'شێوەی کات نادروستە (HH:MM).',
      errCheckoutBeforeIn: 'کاتی دەرچوون دەبێت دوای کاتی هاتن بێت.',
      errCheckoutAfter24h: 'کاتی دەرچوون نابێت لە ٢٤ کاتژمێر دوای هاتن تێپەڕێت.',
      errCheckoutInFuture: 'ناتوانرێت کاتی دەرچوون لە داهاتوودا تۆمار بکرێت.',
      errStaffNoteInvalid: 'ئەندامەکە هەڵبژێرە و تێبینییەک بنووسە کە لە ٢ پیت کەمتر نەبێت.',
      errExportInvalidDates: 'تکایە بەرواری دەستپێک و کۆتایی بە دروستی هەڵبژێرە.',
      errExportInvertedRange: 'بەرواری دەستپێک دەبێت پێش یان یەکسان بێت بە بەرواری کۆتایی.',
      errExportExceeds92Days: 'زۆرترین ماوەی دەرهێنان ٩٢ ڕۆژە بۆ هەر فایلێک.',
    },
  },
  en: {
    appName: 'Iraqi Coffee Community',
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
      favorites: 'My Favorites',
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
      loadMore: 'Load More',
      loadingMore: 'Loading...',
      all: 'All',
      copy: 'Copy',
      print: 'Print',
      memberFallback: 'Member',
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
        'Optional: I agree that Iraqi Coffee Community admins may contact me on this number for offers and events. (Optional – your number stays private and is never shown to members).',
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
      nextDayLabel: 'Next day',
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
    market: {
      title: 'Used Coffee Gear Market',
      subtitle: 'All listings are reviewed by admins before publishing for safety and trust.',
      addListing: 'Add Listing',
      allGovernorates: 'All Governorates',
      emptyTitle: 'No used equipment listed yet',
      emptyDesc: 'Try selecting all governorates or post your first listing.',
      statusPending: 'Pending Admin Review',
      statusSold: 'Sold',
      statusRejected: 'Rejected',
      statusAvailable: 'Available',
      signInForPhone: 'Sign in to view phone',
      markSold: 'Mark as Sold',
      reportListing: 'Report Listing',
      formTitleNew: 'List Used Coffee Gear',
      formTitleEdit: 'Edit Listing (returns to admin review)',
      itemTitleLabel: 'Equipment Name *',
      priceLabel: 'Price (IQD) *',
      descLabel: 'Description & Condition *',
      photosLabel: 'Photos',
      addPhotos: 'Add Photos',
      submitNew: 'Submit Listing for Review',
      submitEdit: 'Save & Submit for Review',
    },
    community: {
      guestGateTitle: 'Community & Ask an Expert',
      postsTab: 'Posts',
      askTab: 'Ask an Expert',
      composerLabel: 'Share your brew or coffee experience with the community',
      composerPlaceholder: 'Write about a crop you tried, latte art, or a barista tip...',
      attachPhoto: 'Attach Photo',
      removePhoto: 'Remove Photo',
      publish: 'Publish',
      emptyPostsTitle: 'No posts yet',
      emptyPostsDesc: 'Be the first to share in the Iraqi Coffee Community!',
      likeUnit: 'likes',
      commentUnit: 'comments',
      addCommentPlaceholder: 'Add a comment...',
      certifiedExpert: 'Certified Expert',
      askHeading: 'Ask Certified Coffee Experts in Iraq',
      askSubtitle: 'Answers in this section are reserved for community-verified experts to guarantee accuracy.',
      requestExpert: 'Apply as Expert',
      questionTitleLabel: 'Question Title *',
      questionDetailsLabel: 'Extra Details (machine, grinder, beans)',
      sendQuestion: 'Send Question to Experts',
      askerLabel: 'Asked by:',
      waitingForExpert: 'Waiting for a certified expert answer...',
      bestAnswer: 'Best Answer',
      markBestAnswer: 'Mark as Best Answer',
      editedTag: '(edited)',
      publishAnswer: 'Publish Answer',
      expertOnlyNote: '* Answering is limited to community-certified experts.',
      answerPlaceholder: 'Write your detailed expert answer (up to 1500 chars)...',
      showMoreComments: 'Show all comments',
    },
    notifications: {
      title: 'Notifications',
      markAllRead: 'Mark all as read',
      emptyTitle: 'No notifications yet',
      emptyDesc: 'Comment replies, expert answers, and admin approvals will appear here.',
    },
    consultations: {
      badge: 'Iraqi Coffee Community Consulting',
      heading: 'Planning to open a specialty cafe in Iraq?',
      subtitle: 'We help with equipment selection, bar layout, menu pricing, barista training, and fresh specialty beans.',
      formTitle: 'Request a Consultation',
      fullNameLabel: 'Full Name *',
      phoneLabel: 'Iraqi Phone Number *',
      govLabel: 'Governorate',
      budgetLabel: 'Estimated Budget',
      conceptLabel: 'Project Idea & Needs *',
      conceptPlaceholder: 'Describe your space, rough location, and what you need guidance on...',
      submitBtn: 'Submit Consultation Request',
      previousRequests: 'Your Previous Requests',
      statusPending: 'Under Review',
      statusApproved: 'Approved',
      statusClosed: 'Closed',
    },
    leaderboard: {
      guestGateTitle: 'Leaderboard & Barista Rankings',
      infoPrefix: 'Contribution points and verified achievements are awarded by admins to level up through',
      levelsTrack: 'Beginner → Intermediate → Pro → Expert',
      emptyTitle: 'No ranked members yet',
      emptyDesc: 'Members will appear here based on their verified community points.',
      pointsUnit: 'pts',
    },
    passport: {
      title: 'Iraqi Coffee Passport',
      subtitle: 'Verify your real visits to specialty roasteries and cafes via location and QR code',
      stampsUnit: 'visit stamps',
      signInPrompt: 'Sign in to start collecting visit stamps',
      signInAction: 'Sign In',
      roasteriesHeading: 'Roasteries in Iraq',
      cafesHeading: 'Cafes in Iraq',
      emptyRoasteries: 'No registered roasteries yet',
      emptyCafes: 'No registered cafes yet',
      verifiedVisit: 'Verified Visit',
      visitsUnit: 'visits',
      lastVisit: 'Last visit:',
      stampAction: 'Stamp Visit',
    },
    journal: {
      newEntryTitle: 'New Tasting Entry',
      coffeePlaceholder: 'Coffee / Crop Name *',
      roasterPlaceholder: 'Roastery name',
      acidity: 'Acidity',
      sweetness: 'Sweetness',
      body: 'Body',
      notesPlaceholder: 'Tasting notes, finish, and cooling changes...',
      saveBtn: 'Save to Journal',
      emptyTitle: 'Your tasting journal is empty',
      emptyDesc: 'Log notes on the coffees you try to build your personal tasting reference.',
    },
    glossary: {
      searchPlaceholder: 'Search specialty coffee glossary...',
      emptyTitle: 'No matching terms found',
    },
    templates: {
      exportPdf: 'Download PDF',
      print: 'Print',
    },
    invite: {
      title: 'Invite Friends to Iraqi Coffee Community',
      subtitle: 'Share your invite link or QR code with baristas and specialty coffee lovers in your city',
    },
    blocked: {
      title: 'Blocked Users',
      emptyTitle: 'No blocked users',
      emptyDesc: 'When you block someone, their content disappears immediately and you can unblock them here.',
      unblockBtn: 'Unblock',
    },
    privacy: {
      title: 'Privacy & Data Protection Policy',
      intro: 'Iraqi Coffee Community is committed to protecting the privacy of all members, baristas, roasteries, and cafe owners.',
      s1Title: '1. Phone Number Privacy:',
      s1Body: 'Your profile phone number is private, visible only to community admins, and is never shared with any sponsor, roastery, or commercial party. Contact numbers entered in job ads, used market listings, or public business pages are shown to viewers of those listings.',
      s2Title: '2. Visitor Access Rules:',
      s2Body: 'Visitors can browse roasteries, crops, recipes, cafes, suppliers, used market, lessons, events, contests, glossary, and tools, while member profiles, posts, jobs, posting, and ratings are reserved for registered members.',
      s3Title: '3. Safety, Blocking & Reporting:',
      s3Body: 'You can report inappropriate content or block any user immediately to hide all of their posts, comments, and listings from your account.',
      s4Title: '4. Geolocation (Nearest to Me):',
      s4Body: 'When tapping "Nearest to me", your location is used locally in your browser only to calculate distances and is never saved to the database or shared with any third party.',
      s5Title: '5. Cafe Team Quality & Shifts Records:',
      s5Body: 'If you are part of a cafe team, your quality logs, shifts, and attendance records are visible only to the cafe owner, its managers, and you.',
    },
    cafeTeam: {
      barTeamTitle: 'Bar Team',
      manageTeamTitle: 'Manage Team',
      addBaristaButton: 'Add Barista',
      searchMemberPlaceholder: 'Search by name or member ID (IQC)...',
      roleLabel: 'Role',
      roleHeadBarista: 'Head Barista',
      roleBarista: 'Barista',
      roleTrainee: 'Trainee',
      sendInviteButton: 'Send Invite',
      addMyselfButton: 'Add Myself to Team',
      pendingInvitesTitle: 'Pending Invites',
      activeMembersTitle: 'Team Members',
      cancelInviteButton: 'Cancel Invite',
      removeMemberButton: 'Remove from Team',
      confirmRemoveMember: 'Are you sure you want to remove this member from the team?',
      declinedBadge: 'Invite Declined',
      inviteSentToast: 'Invite sent successfully',
      inviteNotificationTitle: 'Invitation to join a cafe team',
      acceptButton: 'Accept',
      declineButton: 'Decline',
      acceptPublicNote: 'If you accept, your name, photo, and role will be shown publicly on the cafe page. If the cafe enables quality & shifts tracking, its owner and managers can see your logs and attendance there.',
      worksAtPrefix: 'Works at',
      leaveTeamButton: 'Leave Team',
      confirmLeaveTeam: 'Are you sure you want to leave this cafe team?',
      allowNewInviteButton: 'Allow New Invite',
      inviteInvalidError: 'This invitation is no longer valid',
      loadError: 'Could not load the cafe team',
      emptyOwnerPrompt: 'No bar team members added yet',
      myInvitesTitle: 'Cafe Team Invites',
      myWorkplacesTitle: 'Workplaces',
      declinedInvitesTitle: 'Declined Invites',
      memberInviteSuffix: 'invites you to join as',
      noMemberMatch: 'No matching member found',
      alreadyInTeam: 'This member is already on the team or has an existing invite',
      actionError: 'Could not complete the action, please try again',
      addedMyselfToast: 'You have been added to the team',
    },
    cafeFeatures: {
      sectionTitle: 'Cafe Features & Opening Hours',
      editButton: 'Edit Features & Hours',
      saveButton: 'Save Features & Hours',
      savedToast: 'Cafe features saved successfully',
      saveError: 'Could not save features, please try again',
      emptyState: 'Features have not been added for this cafe yet',
      smokingTitle: 'Smoking Policy',
      smokingUnset: 'Not specified',
      hoursTitle: 'Opening Hours',
      copyToAllDays: 'Copy time to all days',
      openNow: 'Open Now',
      closedNow: 'Closed Now',
      open24h: 'Open 24h',
      closedDay: 'Closed',
      unsetDay: 'Not set',
      customHours: 'Custom hours',
      fromLabel: 'From',
      toLabel: 'To',
      claimUnclaimedPrompt: 'Are you the cafe owner? Claim this page and add details',
      searchPlaceholder: 'Search by cafe name, neighborhood, or governorate...',
      allFiltersButton: 'All Filters',
      clearAllButton: 'Clear All',
      clearFiltersButton: 'Clear Filters',
      showResultsPrefix: 'Show',
      showResultsSuffix: 'cafes',
      noFilterMatches: 'No matching cafes right now — some cafes have not set their features yet',
      quickOpenNow: 'Open Now',
      quickNoSmoking: 'No Smoking',
    },
    cafeMenu: {
      menuButton: 'Menu',
      qrButton: 'Menu QR',
      pageTitlePrefix: 'Menu —',
      emptyVisitor: 'No menu has been added yet',
      addMenuButton: 'Add Menu',
      editMenuButton: 'Edit Menu',
      loadError: 'Could not load the menu, please try again',
      searchPlaceholder: 'Search the menu...',
      allSections: 'All',
      soldOutBadge: 'Sold Out',
      availableToggle: 'Available',
      soldOutToggle: 'Sold Out',
      previewButton: 'Preview',
      backToEditButton: 'Back to Edit',
      saveButton: 'Save Menu',
      savingButton: 'Saving...',
      savedToast: 'Menu saved successfully',
      saveError: 'Could not save the menu, please try again',
      conflictTitle: 'Menu changed on another device',
      conflictBody: 'This menu was updated from another device after you opened the editor. Reload the latest version or overwrite it with yours.',
      conflictReloadButton: 'Reload Latest Version',
      conflictOverwriteButton: 'Save My Version',
      unsavedTitle: 'You have unsaved menu changes. Leave without saving?',
      unsavedStayButton: 'Stay in Editor',
      unsavedLeaveButton: 'Leave Without Saving',
      sectionsTitle: 'Sections',
      addSectionButton: 'Add Section',
      sectionNamePlaceholder: 'Section name (e.g. Specialty Coffee)',
      itemsTitle: 'Items',
      addItemButton: 'Add Item',
      itemNamePlaceholder: 'Item name (2–80 chars)',
      itemDescPlaceholder: 'Short description (optional, up to 200 chars)',
      itemPricePlaceholder: 'Price in IQD',
      itemPhotoButton: 'Add Photo',
      removePhotoButton: 'Remove Photo',
      qrModalTitle: 'Printable Menu QR',
      qrModalHint: 'Print this QR code for tables so guests can open the menu directly without signing in. This QR is completely separate from the visit stamp QR.',
      qrDownloadButton: 'Download Printable PNG',
      qrDownloadedToast: 'Printable Menu QR image downloaded',
      noSearchMatches: 'No matching menu items found',
      backToCafeButton: 'Back to Cafe Page',
      currencySuffix: 'IQD',
    },
    cafeOps: {
      pageTitle: 'Quality & Shifts',
      openOpsButton: 'Quality & Shifts',
      teamOnlyMessage: 'This page is reserved for the cafe team',
      loadError: 'Could not load quality & shifts data, please try again',
      actionError: 'Could not complete the action, please try again',
      activateTitle: 'Activate Quality & Shifts for this Cafe',
      activateDescription: 'Opening & closing checklists, espresso dial-in, fridge temperatures, shifts, and attendance for your bar team. First 3 months free upon activation.',
      activateButton: 'Activate Free for 3 Months',
      activatedToast: 'Quality & Shifts activated successfully',
      notActivatedForStaff: 'The cafe owner has not activated Quality & Shifts yet',
      trialStatusLabel: 'Free trial',
      subscribedStatusLabel: 'Active subscription',
      reminder14Days: 'Free trial ending soon (less than 14 days left)',
      reminder3Days: 'Reminder: less than 3 days left in free trial',
      expiredMessage: 'The free trial has ended. Contact community management to activate a subscription',
      todayTabLabel: 'Today',
      monitorTabLabel: 'Monitor',
      attendanceCardTitle: 'Shift Attendance',
      checkInButton: 'Check In',
      checkOutButton: 'Check Out',
      checkedInToast: 'Shift check-in recorded',
      checkedOutToast: 'Shift check-out recorded',
      checkoutCorrectedBadge: 'Adjusted by management',
      attendancePrivacyNote: 'Only the timestamp is recorded; we never use your location',
      lastApprovedDialInOwn: 'Your last recorded dial-in',
      lastApprovedDialInCafe: 'Last approved cafe dial-in',
      myLogsTodayTitle: 'My Logs Today',
      todayLogsTitle: "Today's Logs",
      notDoneYet: 'Not recorded yet',
      recordButton: 'Record',
      incompleteChecklistWarning: 'Some checklist items are unchecked — you can complete them or save as is.',
      submitAnywayButton: 'Save anyway',
      fridgeTempAlert: 'Alert: Fridge temperature is above 5°C',
      saveLogButton: 'Save Log',
      logSavedToast: 'Log saved successfully',
      myUpcomingShiftsTitle: 'My Upcoming Shifts',
      noUpcomingShifts: 'No upcoming shifts scheduled for you',
      myStaffNotesTitle: 'Management Notes for You',
      todaySummaryTitle: "Today's Summary",
      missingLabel: 'Missing today:',
      deletedToast: 'Deleted successfully',
      weeklyShiftsTitle: 'Weekly Shifts Schedule (Sat – Fri)',
      copyPrevWeekButton: 'Copy Previous Week',
      noPrevWeekShifts: 'No shifts in the previous week to copy',
      copiedPrevWeekToast: 'Previous week schedule copied',
      shiftSavedToast: 'Shift added successfully',
      attendanceComparisonTitle: 'Scheduled vs Actual Attendance',
      noCheckoutBadge: 'No check-out',
      fixCheckoutButton: 'Fix Check-Out Time',
      checkoutCorrectedToast: 'Check-out time corrected successfully',
      weeklySummaryTitle: 'Weekly Summary per Member',
      staffNotesTitle: 'Staff Notes',
      staffNoteVisibilityHint: 'The team member can read this note',
      noteSavedToast: 'Note saved successfully',
      exportPrintTitle: 'Print & Export Records',
      exportCsvButton: 'Export CSV',
      exportingButton: 'Exporting...',
      printButton: 'Print',
      refreshButton: 'Refresh',
      refreshError: 'Could not refresh in the background; showing current data.',
      remainingLabel: 'Remaining',
      dayUnit: 'days',
      untilLabel: 'until',
      showingLatest500Notice: 'Showing the latest 500 records only',
      yesterdayCheckInPrefix: 'Yesterday check-in',
      checkoutExpiredNotice: 'Check-out window expired; ask management to correct it',
      doneLabel: 'Done',
      todayLabel: 'Today',
      yesterdayLabel: 'Yesterday',
      nextDayLabel: 'Next day',
      logOpening: 'Opening',
      logClosing: 'Closing',
      logDialin: 'Espresso Dial-In',
      logTempsWater: 'Temps & Water',
      logWaste: 'Waste',
      logCleaningWeekly: 'Weekly Cleaning',
      logCleaningMonthly: 'Monthly Cleaning',
      tasteSour: 'Sour',
      tasteBalanced: 'Balanced',
      tasteBitter: 'Bitter',
      wasteMilkMl: 'Milk (ml)',
      wasteShotsCount: 'Shots (count)',
      wasteBeansG: 'Beans (g)',
      wasteOther: 'Other',
      grinderLabel: 'Grinder',
      gramUnit: 'g',
      secUnit: 's',
      cropPlaceholder: 'Coffee crop *',
      roasteryPlaceholder: 'Roastery',
      grinderPlaceholder: 'Grinder',
      grindSettingPlaceholder: 'Grind setting',
      dosePlaceholder: 'Dose (g) *',
      yieldPlaceholder: 'Yield (g) *',
      timeSecPlaceholder: 'Time (sec) *',
      tempCPlaceholder: 'Temp (°C)',
      autoRatioLabel: 'Auto brew ratio:',
      tasteLabel: 'Taste:',
      approvedDialInCheckbox: 'Set as current approved dial-in',
      fridgeNamePlaceholder: 'Fridge name',
      fridgeDefaultPrefix: 'Fridge',
      milkFridgeDefault: 'Milk Fridge',
      deleteFridgeAria: 'Remove fridge',
      addFridgeButton: 'Add Fridge',
      tdsLabel: 'Water TDS (ppm) — logging only',
      tdsPlaceholder: 'e.g. 95',
      wasteAmountPlaceholder: 'Amount *',
      wasteReasonPlaceholder: 'Reason (optional)',
      optionalNotePlaceholder: 'Additional note (optional)...',
      errCompleteName: 'Please complete your name in your profile first.',
      errCropRequired: 'Please enter the coffee crop name.',
      errDoseYieldRequired: 'Please enter valid dose and yield numbers.',
      errTimeRequired: 'Please enter extraction time in seconds.',
      errFridgeInvalid: 'Please enter a valid name and temperature for each fridge.',
      errTempOrTdsRequired: 'Please enter at least one fridge reading or TDS value.',
      errWasteQtyRequired: 'Please enter a valid amount.',
      missingItemsCountLabel: 'Missing items:',
      deleteLogAria: 'Delete log',
      prevWeekAria: 'Previous week',
      nextWeekAria: 'Next week',
      selectTeamMemberOption: 'Select team member',
      selectMemberOption: 'Select member',
      fromLabel: 'From',
      toLabel: 'To',
      overnightShiftHint: 'Overnight shift past midnight (next day)',
      shiftNotePlaceholder: 'Shift note (optional)',
      updateShiftButton: 'Update Shift',
      saveShiftButton: 'Save Shift',
      addShiftButton: 'Add Shift',
      noScheduledShifts: 'No scheduled shifts',
      editShiftAria: 'Edit shift',
      deleteShiftAria: 'Delete shift',
      noAttendanceOrShiftsDay: 'No shifts or attendance records for this day.',
      lateMinutesPrefix: 'Late',
      minuteUnit: 'min',
      scheduledLabel: 'Scheduled:',
      unscheduledLabel: 'Unscheduled',
      actualLabel: 'Actual:',
      noCheckInLabel: 'No check-in',
      correctedByLabel: 'Corrected by:',
      managerFallbackLabel: 'Manager',
      saveCorrectionButton: 'Save Correction',
      noActiveTeamMembers: 'No active cafe team members yet.',
      logsCountLabel: 'Logs:',
      attendanceCountLabel: 'Attendance:',
      lateCountLabel: 'Late:',
      staffNotePlaceholder: 'Write a note for the member...',
      addNoteButton: 'Add Note',
      noStaffNotes: 'No staff notes recorded yet.',
      deleteNoteAria: 'Delete note',
      errSelectActiveMember: 'Please select an active team member first.',
      errInvalidShiftRange: 'Please enter different start and end times in HH:MM format.',
      errInvalidTimeFormat: 'Invalid time format (HH:MM).',
      errCheckoutBeforeIn: 'Check-out time must be after check-in time.',
      errCheckoutAfter24h: 'Check-out cannot exceed 24 hours from check-in.',
      errCheckoutInFuture: 'Cannot record a check-out time in the future.',
      errStaffNoteInvalid: 'Select a member and write a note of at least 2 characters.',
      errExportInvalidDates: 'Please select valid start and end dates.',
      errExportInvertedRange: 'Start date must be on or before end date.',
      errExportExceeds92Days: 'Maximum export range is 92 days per file.',
    },
  },
};

export function isRtlLanguage(lang: Language): boolean {
  return lang === 'ar' || lang === 'ku';
}
