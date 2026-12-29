import React, { useMemo, useState } from 'react';
import {
  Award,
  BadgeCheck,
  Ban,
  Flag,
  Heart,
  HelpCircle,
  ImagePlus,
  MessageCircle,
  Send,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ASSETS } from '../../lib/constants';
import { compressImageFile } from '../../lib/imageUpload';
import { AppImage } from '../ui/AppImage';
import { EmptyState, GuestGate } from '../ui/StateViews';

export const CommunityScreen: React.FC<{ initialSubTab?: 'posts' | 'ask' }> = ({ initialSubTab }) => {
  const {
    roleMode,
    currentMember,
    members,
    posts,
    questions,
    blockedUserIds,
    addPost,
    deletePost,
    toggleLikePost,
    addComment,
    addQuestion,
    addExpertAnswer,
    markBestAnswer,
    openReportModal,
    blockUser,
    navigate,
  } = useApp();

  const [subTab, setSubTab] = useState<'posts' | 'ask'>(initialSubTab || 'posts');

  // Post composer
  const [postText, setPostText] = useState('');
  const [postPhoto, setPostPhoto] = useState<string | undefined>(undefined);
  const [postError, setPostError] = useState('');
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  // Ask Expert composer
  const [qTitle, setQTitle] = useState('');
  const [qDetails, setQDetails] = useState('');
  const [qError, setQError] = useState('');
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});

  const visiblePosts = useMemo(
    () => posts.filter((p) => !blockedUserIds.includes(p.authorId)),
    [posts, blockedUserIds]
  );

  const visibleQuestions = useMemo(
    () => questions.filter((q) => !blockedUserIds.includes(q.authorId)),
    [questions, blockedUserIds]
  );

  if (roleMode === 'guest') {
    return <GuestGate sectionTitle="المجتمع واسأل خبير" />;
  }

  const isExpert = currentMember?.category === 'خبير أو مستشار' || roleMode === 'admin';

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageFile(file, { maxWidth: 900, quality: 0.72 });
    setPostPhoto(compressed);
  };

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (postText.trim().length < 3) {
      setPostError('اكتب محتوى المنشور أولاً.');
      return;
    }
    addPost(postText, postPhoto);
    setPostText('');
    setPostPhoto(undefined);
    setPostError('');
  };

  const handleCreateQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (qTitle.trim().length < 5) {
      setQError('اكتب عنوان السؤال بوضوح (5 أحرف على الأقل).');
      return;
    }
    addQuestion(qTitle, qDetails);
    setQTitle('');
    setQDetails('');
    setQError('');
  };

  return (
    <div className="space-y-4">
      {/* Switcher */}
      <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#E6D8C6]/60 rounded-2xl">
        <button
          type="button"
          onClick={() => setSubTab('posts')}
          className={`min-h-[44px] rounded-xl text-sm font-semibold transition-colors ${
            subTab === 'posts' ? 'bg-[#FFFDF9] text-[#8E1B1B] shadow-xs' : 'text-[#7A675C]'
          }`}
        >
          المنشورات ({visiblePosts.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('ask')}
          className={`min-h-[44px] rounded-xl text-sm font-semibold transition-colors ${
            subTab === 'ask' ? 'bg-[#FFFDF9] text-[#8E1B1B] shadow-xs' : 'text-[#7A675C]'
          }`}
        >
          اسأل خبير ({visibleQuestions.length})
        </button>
      </div>

      {subTab === 'posts' ? (
        <div className="space-y-4">
          {/* Post Composer */}
          <form
            onSubmit={handleCreatePost}
            className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
          >
            <label htmlFor="new-post-input" className="block text-sm font-semibold text-[#2A1A14]">
              شارك تجربتك أو كوب اليوم مع المجتمع
            </label>
            <textarea
              id="new-post-input"
              rows={3}
              value={postText}
              onChange={(e) => {
                setPostText(e.target.value);
                setPostError('');
              }}
              placeholder="اكتب عن محصول جربته، رسمة لاتيه، أو نصيحة للباريستات..."
              className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3.5 py-2.5 text-sm"
            />
            {postPhoto && (
              <div className="relative">
                <img
                  src={postPhoto}
                  alt="معاينة الصورة"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-40 object-cover rounded-xl"
                />
                <button
                  type="button"
                  onClick={() => setPostPhoto(undefined)}
                  className="absolute top-2 end-2 px-2.5 py-1 rounded-lg bg-black/70 text-white text-xs"
                >
                  إزالة الصورة
                </button>
              </div>
            )}
            {postError && <p className="text-xs text-[#8E1B1B]">{postError}</p>}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <label className="min-h-[44px] px-3 rounded-xl border border-[#E6D8C6] bg-[#F6EDE0]/60 text-xs font-medium text-[#2A1A14] flex items-center gap-1.5 cursor-pointer hover:border-[#C49A3F]">
                  <ImagePlus className="w-4 h-4 text-[#8E1B1B]" />
                  <span>إرفاق صورة</span>
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={() => setPostPhoto(ASSETS.v60Brew)}
                  className="min-h-[44px] px-3 rounded-xl border border-[#E6D8C6] text-xs text-[#7A675C] hover:text-[#2A1A14]"
                >
                  صورة تجريبية
                </button>
              </div>
              <button
                type="submit"
                className="min-h-[48px] px-5 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414]"
              >
                نشر (+15 نقطة)
              </button>
            </div>
          </form>

          {/* Feed */}
          {visiblePosts.length === 0 ? (
            <EmptyState title="لا توجد منشورات بعد" description="كن أول من ينشر في مجتمع القهوة العراقي!" />
          ) : (
            visiblePosts.map((post) => {
              const author = members.find((m) => m.id === post.authorId);
              const isOwn = currentMember?.id === post.authorId || roleMode === 'admin';
              const liked = currentMember ? post.likes.includes(currentMember.id) : false;
              const visibleComments = post.comments.filter((c) => !blockedUserIds.includes(c.authorId));

              return (
                <article
                  key={post.id}
                  className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => author && navigate({ name: 'profile', memberId: author.id })}
                      className="flex items-center gap-2.5 text-start"
                    >
                      <div className="w-10 h-10 rounded-xl bg-[#8E1B1B] text-white font-heading font-bold flex items-center justify-center shrink-0">
                        {author?.fullName.charAt(0) || 'ع'}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-[#2A1A14] flex items-center gap-1">
                          <span>{author?.fullName || 'عضو'}</span>
                          {author?.verified && <BadgeCheck className="w-4 h-4 text-[#8E1B1B]" />}
                        </div>
                        <div className="text-xs text-[#7A675C]">
                          {author?.category} · {author?.governorate} · {post.createdAt}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1">
                      {isOwn ? (
                        <button
                          type="button"
                          onClick={() => deletePost(post.id)}
                          aria-label="حذف المنشور"
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#7A675C] hover:text-[#8E1B1B] hover:bg-[#F6EDE0]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              openReportModal({
                                targetType: 'post',
                                targetId: post.id,
                                targetLabel: `منشور ${author?.fullName || ''}`,
                              })
                            }
                            aria-label="إبلاغ عن المنشور"
                            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#7A675C] hover:text-[#8E1B1B]"
                          >
                            <Flag className="w-4 h-4" />
                          </button>
                          {author && (
                            <button
                              type="button"
                              onClick={() => blockUser(author.id)}
                              aria-label={`حظر ${author.fullName}`}
                              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#7A675C] hover:text-[#8E1B1B]"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  <p className="text-sm text-[#2A1A14] leading-relaxed whitespace-pre-line">{post.content}</p>

                  {post.photo && (
                    <AppImage
                      src={post.photo}
                      alt="صورة المنشور"
                      className="w-full max-h-72 object-cover rounded-xl"
                    />
                  )}

                  {/* Actions */}
                  <div className="flex items-center gap-4 pt-1 border-t border-[#E6D8C6]/70">
                    <button
                      type="button"
                      onClick={() => toggleLikePost(post.id)}
                      className={`min-h-[44px] px-2 flex items-center gap-1.5 text-xs font-semibold ${
                        liked ? 'text-[#8E1B1B]' : 'text-[#7A675C]'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${liked ? 'fill-[#8E1B1B]' : ''}`} />
                      <span className="tabular-nums">{post.likes.length} إعجاب</span>
                    </button>
                    <span className="text-xs text-[#7A675C] flex items-center gap-1.5 tabular-nums">
                      <MessageCircle className="w-4 h-4" aria-hidden="true" />
                      {visibleComments.length} تعليق
                    </span>
                  </div>

                  {/* Comments */}
                  {visibleComments.length > 0 && (
                    <div className="space-y-2 bg-[#F6EDE0]/60 rounded-xl p-3">
                      {visibleComments.map((cm) => {
                        const cmAuthor = members.find((m) => m.id === cm.authorId);
                        return (
                          <div key={cm.id} className="text-xs space-y-0.5">
                            <div className="flex items-center justify-between">
                              <strong className="text-[#2A1A14]">{cmAuthor?.fullName || 'عضو'}</strong>
                              <span className="text-[#7A675C]">{cm.createdAt}</span>
                            </div>
                            <p className="text-[#2A1A14]/90 leading-relaxed">{cm.content}</p>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Add comment */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const text = (commentDrafts[post.id] || '').trim();
                      if (!text) return;
                      addComment(post.id, text);
                      setCommentDrafts((prev) => ({ ...prev, [post.id]: '' }));
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      aria-label={`اكتب تعليقاً على منشور ${author?.fullName || ''}`}
                      value={commentDrafts[post.id] || ''}
                      onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))}
                      placeholder="أضف تعليقاً..."
                      className="flex-1 min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                    />
                    <button
                      type="submit"
                      aria-label="إرسال التعليق"
                      className="min-w-[44px] min-h-[44px] rounded-xl bg-[#8E1B1B] text-white flex items-center justify-center"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </article>
              );
            })
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Ask Expert Form */}
          <form
            onSubmit={handleCreateQuestion}
            className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-[#8E1B1B]">
              <HelpCircle className="w-5 h-5" aria-hidden="true" />
              <h2 className="font-heading text-sm font-bold">اسأل خبراء ومستشاري القهوة في العراق</h2>
            </div>
            <p className="text-xs text-[#7A675C]">
              الإجابات في هذا القسم حصرية لحسابات «خبير أو مستشار» لضمان دقة المعلومات الفنية.
            </p>
            <div>
              <label htmlFor="ask-title" className="block text-xs font-medium mb-1">
                عنوان سؤالك *
              </label>
              <input
                id="ask-title"
                value={qTitle}
                onChange={(e) => {
                  setQTitle(e.target.value);
                  setQError('');
                }}
                placeholder="مثال: كيف أعالج الطعم المالح في شوت الإسبريسو؟"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="ask-details" className="block text-xs font-medium mb-1">
                تفاصيل إضافية (المكينة، الطاحونة، المحصول)
              </label>
              <textarea
                id="ask-details"
                rows={2}
                value={qDetails}
                onChange={(e) => setQDetails(e.target.value)}
                className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3.5 py-2 text-sm"
              />
            </div>
            {qError && <p className="text-xs text-[#8E1B1B]">{qError}</p>}
            <button
              type="submit"
              className="min-h-[48px] px-5 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414]"
            >
              إرسال السؤال للخبراء
            </button>
          </form>

          {/* Questions List */}
          {visibleQuestions.map((q) => {
            const asker = members.find((m) => m.id === q.authorId);
            const canPickBest = currentMember?.id === q.authorId || roleMode === 'admin';
            return (
              <article key={q.id} className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
                <div>
                  <h3 className="font-heading text-base font-bold text-[#2A1A14]">{q.title}</h3>
                  {q.details && <p className="text-sm text-[#7A675C] mt-1 leading-relaxed">{q.details}</p>}
                  <p className="text-xs text-[#7A675C] mt-1.5">
                    السائل: {asker?.fullName || 'عضو'} · {q.createdAt}
                  </p>
                </div>

                {/* Expert Answers */}
                {q.answers.length === 0 ? (
                  <p className="text-xs text-[#7A675C] bg-[#F6EDE0] rounded-xl p-3">
                    بانتظار إجابة أحد الخبراء والمستشارين المعتمدين...
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {q.answers.map((ans) => {
                      const expert = members.find((m) => m.id === ans.expertId);
                      const isBest = q.bestAnswerId === ans.id;
                      return (
                        <div
                          key={ans.id}
                          className={`p-3.5 rounded-xl border space-y-1.5 ${
                            isBest
                              ? 'bg-[#FDF6E7] border-[#C49A3F]'
                              : 'bg-[#F6EDE0]/60 border-[#E6D8C6]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-[#2A1A14]">
                              <span>{expert?.fullName || 'خبير'}</span>
                              <span className="text-[#8E1B1B] font-normal">· خبير ومستشار</span>
                            </div>
                            {isBest ? (
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#8E1B1B]">
                                <Award className="w-4 h-4 text-[#C49A3F]" />
                                أفضل إجابة
                              </span>
                            ) : (
                              canPickBest && (
                                <button
                                  type="button"
                                  onClick={() => markBestAnswer(q.id, ans.id)}
                                  className="text-xs font-semibold text-[#8E1B1B] hover:underline"
                                >
                                  تحديد كأفضل إجابة
                                </button>
                              )
                            )}
                          </div>
                          <p className="text-sm text-[#2A1A14] leading-relaxed">{ans.content}</p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Answer box ONLY for Experts/Admins */}
                {isExpert ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const txt = (answerDrafts[q.id] || '').trim();
                      if (txt.length < 5) return;
                      addExpertAnswer(q.id, txt);
                      setAnswerDrafts((prev) => ({ ...prev, [q.id]: '' }));
                    }}
                    className="flex items-center gap-2 pt-1"
                  >
                    <input
                      aria-label={`أجب كخبير على ${q.title}`}
                      value={answerDrafts[q.id] || ''}
                      onChange={(e) => setAnswerDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder="اكتب إجابتك التخصصية كخبير..."
                      className="flex-1 min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                    />
                    <button
                      type="submit"
                      className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold"
                    >
                      نشر الإجابة
                    </button>
                  </form>
                ) : (
                  <p className="text-[11px] text-[#7A675C]">
                    * الإجابة متاحة فقط لحسابات فئة «خبير أو مستشار».
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
