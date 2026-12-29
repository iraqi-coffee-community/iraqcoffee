import { signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import {
  CommunityPost,
  Member,
  PersonalBean,
  PremiumPaymentRequest,
  Recipe,
  ReportItem,
  UsedListing,
} from '../types';

export interface CloudMemberRecord {
  publicDoc: Record<string, unknown> | null;
  privateDoc: Record<string, unknown> | null;
}

export async function signInWithGoogleFirebase(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function fetchMemberFromCloud(uid: string): Promise<CloudMemberRecord> {
  const pubPath = `members_public/${uid}`;
  const privPath = `members_private/${uid}`;
  try {
    const [pubSnap, privSnap] = await Promise.all([
      getDoc(doc(db, 'members_public', uid)),
      getDoc(doc(db, 'members_private', uid)),
    ]);
    return {
      publicDoc: pubSnap.exists() ? pubSnap.data() : null,
      privateDoc: privSnap.exists() ? privSnap.data() : null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${pubPath} | ${privPath}`);
  }
}

export async function upsertMemberToCloud(uid: string, member: Member, email?: string): Promise<void> {
  const pubRef = doc(db, 'members_public', uid);
  const privRef = doc(db, 'members_private', uid);

  try {
    const existingPub = await getDoc(pubRef);
    if (!existingPub.exists()) {
      await setDoc(pubRef, {
        uid,
        memberNumber: member.memberNumber,
        fullName: member.fullName.slice(0, 100),
        category: member.category.slice(0, 60),
        governorate: member.governorate.slice(0, 40),
        workplace: (member.workplace || '').slice(0, 120),
        bio: (member.bio || '').slice(0, 600),
        lookingForWork: Boolean(member.lookingForWork),
        verified: false,
        points: 0,
        premiumUntil: '',
        gearCount: Math.min(100, member.gearList.length),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(pubRef, {
        fullName: member.fullName.slice(0, 100),
        category: member.category.slice(0, 60),
        governorate: member.governorate.slice(0, 40),
        workplace: (member.workplace || '').slice(0, 120),
        bio: (member.bio || '').slice(0, 600),
        lookingForWork: Boolean(member.lookingForWork),
        gearCount: Math.min(100, member.gearList.length),
        updatedAt: serverTimestamp(),
      });
    }

    const existingPriv = await getDoc(privRef);
    if (!existingPriv.exists()) {
      await setDoc(privRef, {
        uid,
        phone: member.phone,
        email: (email || '').slice(0, 160),
        consentTonBonContact: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(privRef, {
        phone: member.phone,
        email: (email || '').slice(0, 160),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `members_public/${uid}`);
  }
}

export async function syncRecipeToCloud(uid: string, authorName: string, recipe: Recipe): Promise<void> {
  const safeId = recipe.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  const path = `recipes/${safeId}`;
  try {
    await setDoc(doc(db, 'recipes', safeId), {
      authorUid: uid,
      authorName: authorName.slice(0, 100),
      title: recipe.title.slice(0, 140),
      method: recipe.method.slice(0, 40),
      cropId: (recipe.cropId || '').slice(0, 80),
      customCoffeeName: (recipe.customCoffeeName || '').slice(0, 120),
      doseGrams: Math.max(1, Math.min(500, Number(recipe.doseGrams) || 16)),
      waterMl: Math.max(1, Math.min(5000, Number(recipe.waterMl) || 250)),
      tempC: Math.max(1, Math.min(100, Number(recipe.tempC) || 92)),
      timeDisplay: recipe.timeDisplay.slice(0, 20),
      grinderId: (recipe.grinderId || '').slice(0, 80),
      grindSetting: (recipe.grindSetting || 'متوسط').slice(0, 80),
      steps: recipe.steps.slice(0, 12).map((s) => s.slice(0, 250)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncPostToCloud(uid: string, authorName: string, post: CommunityPost): Promise<void> {
  const safeId = post.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  const path = `posts/${safeId}`;
  try {
    await setDoc(doc(db, 'posts', safeId), {
      authorUid: uid,
      authorName: authorName.slice(0, 100),
      content: post.content.slice(0, 2000),
      tags: [],
      likesCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncMarketListingToCloud(
  uid: string,
  sellerName: string,
  listing: UsedListing
): Promise<void> {
  const safeId = listing.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  const path = `market_listings/${safeId}`;
  try {
    await setDoc(doc(db, 'market_listings', safeId), {
      sellerUid: uid,
      sellerName: sellerName.slice(0, 100),
      title: listing.title.slice(0, 140),
      description: listing.description.slice(0, 1200),
      priceIQD: Math.max(5000, Math.min(100000000, Number(listing.priceIQD) || 5000)),
      governorate: listing.governorate.slice(0, 40),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncPremiumRequestToCloud(uid: string, req: PremiumPaymentRequest): Promise<void> {
  const safeId = req.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  const path = `premium_requests/${safeId}`;
  try {
    await setDoc(doc(db, 'premium_requests', safeId), {
      memberUid: uid,
      paymentMethod: req.paymentMethod.slice(0, 60),
      reference: req.referenceCode.slice(0, 120),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncReportToCloud(uid: string, report: ReportItem): Promise<void> {
  const safeId = report.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  const safeTargetId = report.targetId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  const mappedTarget = report.targetType === 'comment' ? 'post' : report.targetType;
  const path = `reports/${safeId}`;
  try {
    await setDoc(doc(db, 'reports', safeId), {
      reporterUid: uid,
      targetType: mappedTarget,
      targetId: safeTargetId,
      reason: report.reason.slice(0, 500),
      status: 'open',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncPersonalBeanToCloud(uid: string, bean: PersonalBean): Promise<void> {
  const safeId = bean.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  const path = `members_private/${uid}/personal_beans/${safeId}`;
  try {
    await setDoc(doc(db, 'members_private', uid, 'personal_beans', safeId), {
      ownerUid: uid,
      name: bean.beanName.slice(0, 120),
      roastery: bean.roasteryName.slice(0, 120),
      roastDate: (bean.grindSetting || '').slice(0, 20),
      preferredMethod: (bean.method || '').slice(0, 40),
      rating: Math.max(1, Math.min(5, Number(bean.rating) || 4)),
      notes: (bean.notes || '').slice(0, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchCloudRecipes(): Promise<Recipe[]> {
  const path = 'recipes';
  try {
    const q = query(collection(db, path), where('doseGrams', '>', 0), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        authorId: String(data.authorUid || 'm1'),
        cropId: data.cropId ? String(data.cropId) : undefined,
        customCoffeeName: data.customCoffeeName ? String(data.customCoffeeName) : undefined,
        title: String(data.title || ''),
        method: (data.method || 'V60') as Recipe['method'],
        doseGrams: Number(data.doseGrams || 16),
        waterMl: Number(data.waterMl || 256),
        tempC: Number(data.tempC || 92),
        timeDisplay: String(data.timeDisplay || '2:45'),
        grinderId: String(data.grinderId || 'g1'),
        grindSetting: String(data.grindSetting || ''),
        steps: Array.isArray(data.steps) ? data.steps.map(String) : [],
        photo: '/src/assets/images/v60_pourover_brew_1797639138199.jpg',
        createdAt: new Date().toISOString().slice(0, 10),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
