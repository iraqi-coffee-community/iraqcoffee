import { Cafe, Language, Roastery, ScreenRoute } from '../types';
import { routeToPath } from './urlRouting';

export const CANONICAL_ORIGIN = 'https://www.iraqcoffee.app';
export const OG_IMAGE_URL = `${CANONICAL_ORIGIN}/og-image-v2.png`;

export interface PageSeoMetadata {
  title: string;
  description: string;
  canonical: string;
  robots: 'index, follow' | 'noindex, nofollow';
}

const BASE_SITE_NAME: Record<Language, string> = {
  ar: 'مجتمع القهوة العراقي',
  ku: 'کۆمەڵگای قاوەی عێراقی',
  en: 'Iraqi Coffee Community',
};

const ROUTE_SEO_AR: Record<string, { title: string; description: string }> = {
  home: {
    title: 'مجتمع القهوة العراقي',
    description:
      'المنصة العراقية الأولى لمحبي القهوة المختصة والباريستا والمحامص والكافيهات في جميع محافظات العراق.',
  },
  recipes: {
    title: 'وصفات القهوة المختصة ودليل الطواحين',
    description: 'تصفح وصفات V60 وإسبريسو وإيروبرس وكيمكس مع درجات الطحن المجرّبة من باريستا العراق.',
  },
  community: {
    title: 'المجتمع واسأل خبير القهوة',
    description: 'نقاشات القهوة المختصة وتبادل الخبرات بين الباريستا ومحبي القهوة في العراق.',
  },
  jobs: {
    title: 'وظائف الباريستا والشفتات ودليل الرواتب في العراق',
    description: 'فرص عمل باريستا، شفتات يومية، ملفات الباحثين عن عمل، ودليل رواتب مجهول في العراق.',
  },
  tools: {
    title: 'أدوات الباريستا — حاسبة النسب وكلفة الكوب والمعايرة',
    description: 'حاسبة نسب التحضير، حاسبة كلفة الكوب، تايمر التقطير، ومساعد معايرة الإسبريسو.',
  },
  roasteries: {
    title: 'دليل المحامص العراقية والمحاصيل المختصة',
    description: 'استكشف المحامص العراقية ومحاصيل البن الطازجة وإعدادات الطحن المقترحة من المجتمع.',
  },
  cafes: {
    title: 'خريطة ودليل كافيهات القهوة المختصة في العراق',
    description: 'خريطة تفاعلية للكافيهات في العراق مع تقييمات وتجارب الأعضاء وعروضهم الحصرية وأفضل 10 كافيهات.',
  },
  favorites: {
    title: 'مفضلتي — الكافيهات المحفوظة',
    description: 'قائمتك الخاصة للكافيهات المختصة المحفوظة في مجتمع القهوة العراقي.',
  },
  suppliers: {
    title: 'دليل وخريطة مجهّزي القهوة والمكائن في العراق',
    description: 'المجهّزون للبن والمكائن والأكواب والتغليف في جميع محافظات العراق على الخريطة.',
  },
  market: {
    title: 'سوق معدات القهوة المستعملة في العراق',
    description: 'بيع وشراء طواحين ومكائن وأدوات القهوة المختصة المستعملة بمراجعة الإدارة في العراق.',
  },
  consultations: {
    title: 'استشارات فتح كافيه مختص في العراق',
    description: 'اطلب استشارة مهنية لتأسيس وتجهيز الكافيهات والمحامص في العراق.',
  },
  events: {
    title: 'فعاليات وجلسات تذوق القهوة في العراق',
    description: 'تعرّف على فعاليات وجلسات تذوق القهوة القادمة وسجّل حضورك مجاناً.',
  },
  contests: {
    title: 'مسابقات اللاتيه آرت والتقطير في العراق',
    description: 'شارك وصوّت في مسابقات القهوة المختصة لمجتمع القهوة العراقي.',
  },
  lessons: {
    title: 'دروس القهوة المختصة والتحضير',
    description: 'دروس تعليمية منظمة لتطوير مهارات التحضير والباريستا من المبتدئ حتى الخبير.',
  },
  leaderboard: {
    title: 'المتصدرون في مجتمع القهوة العراقي',
    description: 'قائمة الأعضاء الأكثر مساهمة وتفاعلاً في مجتمع القهوة العراقي.',
  },
  premium: {
    title: 'العضوية المميزة — مجتمع القهوة العراقي',
    description: 'مزايا العضوية المميزة السنوية لأعضاء مجتمع القهوة العراقي.',
  },
  passport: {
    title: 'جواز القهوة العراقي',
    description: 'وثّق زياراتك للكافيهات والمحامص العراقية واجمع الأختام الرقمية.',
  },
  journal: {
    title: 'دفتر التذوق الشخصي',
    description: 'سجّل ملاحظات التذوق والحمضية والحلاوة والقوام لمحاصيل القهوة التي تجربها.',
  },
  glossary: {
    title: 'قاموس مصطلحات القهوة المختصة',
    description: 'دليل مبسّط بالعربية والإنكليزية لأهم مصطلحات التحضير والتحميص والتذوق.',
  },
  templates: {
    title: 'قوالب جاهزة للكافيهات والباريستا',
    description: 'قوالب عملية مجانية لإدارة البار، معايرة الإسبريسو، وجداول التنظيف.',
  },
  invite: {
    title: 'ادعُ أصدقاءك إلى مجتمع القهوة العراقي',
    description: 'شارك رابط الدعوة مع محبي القهوة والباريستا في العراق.',
  },
  notifications: {
    title: 'الإشعارات',
    description: 'أحدث الإشعارات والتنبيهات الخاصة بحسابك في مجتمع القهوة العراقي.',
  },
  profile: {
    title: 'الملف الشخصي وبطاقة العضوية IQC',
    description: 'بطاقة العضوية الرقمية IQC ومعرض الأعمال ومعدات التحضير.',
  },
  privacy: {
    title: 'سياسة الخصوصية وحماية البيانات',
    description: 'كيف نحمي بياناتك ورقم هاتفك وموقعك الجغرافي في مجتمع القهوة العراقي.',
  },
  blocked: {
    title: 'المستخدمون المحظورون',
    description: 'إدارة قائمة الحسابات المحظورة في حسابك.',
  },
  admin: {
    title: 'لوحة الإدارة',
    description: 'إدارة طلبات ومحتوى مجتمع القهوة العراقي.',
  },
};

export function buildPageSeo(
  route: ScreenRoute,
  options: {
    cafes?: Cafe[];
    roasteries?: Roastery[];
    lang?: Language;
  } = {}
): PageSeoMetadata {
  const lang = options.lang || 'ar';
  const siteName = BASE_SITE_NAME[lang];

  if (route.name === 'not_found') {
    const cleanPath = route.path && route.path.startsWith('/') ? route.path : '/404';
    return {
      title: `الصفحة غير موجودة (404) | ${siteName}`,
      description: 'الصفحة المطلوبة غير موجودة في مجتمع القهوة العراقي.',
      canonical: `${CANONICAL_ORIGIN}${cleanPath}`,
      robots: 'noindex, nofollow',
    };
  }

  const path = routeToPath(route);
  const canonicalPath = path === '/' ? '/' : path.split('?')[0];
  const canonical = `${CANONICAL_ORIGIN}${canonicalPath}`;

  if (route.name === 'cafes' && route.subView === 'ops') {
    const cafe = route.cafeId && options.cafes ? options.cafes.find((c) => c.id === route.cafeId) : undefined;
    return {
      title: cafe ? `الجودة والشفتات — ${cafe.name} | ${siteName}` : `الجودة والشفتات | ${siteName}`,
      description: 'صفحة متابعة الجودة والشفتات والحضور الخاصة بفريق الكافيه.',
      canonical,
      robots: 'noindex, nofollow',
    };
  }

  if (route.name === 'cafes' && route.cafeId && options.cafes) {
    const cafe = options.cafes.find((c) => c.id === route.cafeId);
    if (cafe) {
      if (route.subView === 'menu') {
        return {
          title: `منيو ${cafe.name} – ${cafe.governorate} | ${siteName}`,
          description: `تصفح قائمة المشروبات والأسعار في ${cafe.name} (${cafe.governorate}) على ${siteName}.`,
          canonical,
          robots: 'index, follow',
        };
      }
      return {
        title: `${cafe.name} – ${cafe.governorate} | ${siteName}`,
        description: `${cafe.about || cafe.specialty} — تقييمات وتجارب الأعضاء وعروض ${cafe.name} في ${cafe.governorate}.`,
        canonical,
        robots: 'index, follow',
      };
    }
  }

  if (route.name === 'roasteries' && route.roasteryId && options.roasteries) {
    const roastery = options.roasteries.find((r) => r.id === route.roasteryId);
    if (roastery) {
      return {
        title: `${roastery.name} – ${roastery.city} | ${siteName}`,
        description: `${roastery.about} — تصفح محاصيل ${roastery.name} وإعدادات الطحن في ${siteName}.`,
        canonical,
        robots: 'index, follow',
      };
    }
  }

  const entry = ROUTE_SEO_AR[route.name] || ROUTE_SEO_AR.home;
  const fullTitle = route.name === 'home' ? entry.title : `${entry.title} | ${siteName}`;
  const isPrivateScreen =
    route.name === 'admin' ||
    route.name === 'blocked' ||
    route.name === 'notifications' ||
    route.name === 'favorites';

  return {
    title: fullTitle,
    description: entry.description,
    canonical,
    robots: isPrivateScreen ? 'noindex, nofollow' : 'index, follow',
  };
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

/**
 * Applies per-page title, description, canonical, OpenGraph, Twitter, and robots meta tags.
 */
export function applyPageSeo(
  route: ScreenRoute,
  options: {
    cafes?: Cafe[];
    roasteries?: Roastery[];
    lang?: Language;
  } = {}
): PageSeoMetadata {
  const seo = buildPageSeo(route, options);
  if (typeof document === 'undefined') return seo;

  document.title = seo.title;
  upsertCanonical(seo.canonical);
  upsertMeta('name', 'description', seo.description);
  upsertMeta('name', 'robots', seo.robots);
  upsertMeta('property', 'og:title', seo.title);
  upsertMeta('property', 'og:description', seo.description);
  upsertMeta('property', 'og:url', seo.canonical);
  upsertMeta('property', 'og:image', OG_IMAGE_URL);
  upsertMeta('name', 'twitter:title', seo.title);
  upsertMeta('name', 'twitter:description', seo.description);
  upsertMeta('name', 'twitter:image', OG_IMAGE_URL);

  return seo;
}
