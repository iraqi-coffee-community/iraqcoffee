import React, { useMemo, useState } from 'react';
import {
  Award,
  BadgeCheck,
  Ban,
  Edit3,
  Flag,
  Heart,
  HelpCircle,
  ImagePlus,
  MessageCircle,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ASSETS } from '../../lib/constants';
import { formatBaghdadDateTime, formatRelativeBaghdadTime } from '../../lib/dateUtils';
import { uploadImageToBlob } from '../../lib/imageUpload';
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
    isCurrentUserExpert,
    adminProfile,
    hasAdminPerm,
    addPost,
    deletePost,
    toggleLikePost,
    addComment,
    addQuestion,
    addExpertAnswer,
    updateExpertAnswer,
    deleteExpertAnswer,
    markBestAnswer,
    openReportModal,
    blockUser,
    navigate,
    postsHasMore,
    loadingMorePosts,
    loadMorePosts,
    lang,
    t,
  } = useApp();

  const [subTab, setSubTab] = useState<'posts' | 'ask'>(initialSubTab || 'posts');
  const [expandedCommentsPostIds, setExpandedCommentsPostIds] = useState<Record<string, boolean>>({});

  // Post composer
  const [postText, setPostText] = useState('');
  const [postPhoto, setPostPhoto] = useState<string | undefined>(undefined);
  const [postError, setPostError] = useState('');
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  // Ask Expert composer & answer edit/delete state
  const [qTitle, setQTitle] = useState('');
  const [qDetails, setQDetails] = useState('');
  const [qError, setQError] = useState('');
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [editingAnswerId, setEditingAnswerId] = useState<string | null>(null);
  const [editAnswerText, setEditAnswerText] = useState('');
  const [savingAnswerId, setSavingAnswerId] = useState<string | null>(null);
  const [confirmDeleteAnswerId, setConfirmDeleteAnswerId] = useState<string | null>(null);

  const visiblePosts = useMemo(
    () => posts.filter((p) => !blockedUserIds.includes(p.authorId)),
    [posts, blockedUserIds]
  );

  const visibleQuestions = useMemo(
    () => questions.filter((q) => !blockedUserIds.includes(q.authorId)),
    [questions, blockedUserIds]
  );

  if (roleMode === 'guest') {
    return <GuestGate sectionTitle={t.community.guestGateTitle} />;
  }

  const isExpert = isCurrentUserExpert;
  const canModerateAnswers = adminProfile.isSuperAdmin || hasAdminPerm('manage_content');

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uploaded = await uploadImageToBlob(file, {
        entityType: 'post',
        entityId: 'community-post',
      });
      setPostPhoto(uploaded.url);
    } catch (err) {
      setPostError(err instanceof Error ? err.message : 'تعذّر رفع صورة المنشور.');
    }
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
          {t.community.postsTab} ({visiblePosts.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('ask')}
          className={`min-h-[44px] rounded-xl text-sm font-semibold transition-colors ${
            subTab === 'ask' ? 'bg-[#FFFDF9] text-[#8E1B1B] shadow-xs' : 'text-[#7A675C]'
          }`}
        >
          {t.community.askTab} ({visibleQuestions.length})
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
              {t.community.composerLabel}
            </label>
            <textarea
              id="new-post-input"
              rows={3}
              value={postText}
              onChange={(e) => {
                setPostText(e.target.value);
                setPostError('');
              }}
              placeholder={t.community.composerPlaceholder}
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
                  {t.community.removePhoto}
                </button>
              </div>
            )}
            {postError && <p className="text-xs text-[#8E1B1B]">{postError}</p>}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <label className="min-h-[44px] px-3 rounded-xl border border-[#E6D8C6] bg-[#F6EDE0]/60 text-xs font-medium text-[#2A1A14] flex items-center gap-1.5 cursor-pointer hover:border-[#C49A3F]">
                  <ImagePlus className="w-4 h-4 text-[#8E1B1B]" />
                  <span>{t.community.attachPhoto}</span>
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={() => setPostPhoto(ASSETS.v60Brew)}
                  className="min-h-[44px] px-3 rounded-xl border border-[#E6D8C6] text-xs text-[#7A675C] hover:text-[#2A1A14]"
                >
                  {t.community.samplePhoto}
                </button>
              </div>
              <button
                type="submit"
                className="min-h-[48px] px-5 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414]"
              >
                {t.community.publish}
              </button>
            </div>
          </form>

          {/* Feed */}
          {visiblePosts.length === 0 ? (
            <EmptyState title={t.community.emptyPostsTitle} description={t.community.emptyPostsDesc} />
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
                        <div className="text-sm font-bold text-[#2A1A14] flex flex-wrap items-center gap-1.5">
                          <span>{author?.fullName || 'عضو'}</span>
                          {author?.verified && <BadgeCheck className="w-4 h-4 text-[#8E1B1B]" />}
                          {author?.isExpert && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#C49A3F]/20 border border-[#C49A3F]/50 text-[#6F4F0F] text-[10px] font-bold">
                              <ShieldCheck className="w-3 h-3 text-[#8E1B1B]" />
                              خبير معتمد
                            </span>
                          )}
                        </div>
                        <div
                          className="text-xs text-[#7A675C]"
                          title={formatBaghdadDateTime(post.createdAt, lang)}
                        >
                          {author?.category} · {author?.governorate} ·{' '}
                          {formatRelativeBaghdadTime(post.createdAt, lang)}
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
                      <span className="tabular-nums">{post.likes.length} {t.community.likeUnit}</span>
                    </button>
                    <span className="text-xs text-[#7A675C] flex items-center gap-1.5 tabular-nums">
                      <MessageCircle className="w-4 h-4" aria-hidden="true" />
                      {visibleComments.length} {t.community.commentUnit}
                    </span>
                  </div>

                  {/* Comments (newest 4 shown first, expandable with Load More) */}
                  {visibleComments.length > 0 && (() => {
                    const isExpanded = Boolean(expandedCommentsPostIds[post.id]);
                    const shownComments =
                      isExpanded || visibleComments.length <= 4
                        ? visibleComments
                        : visibleComments.slice(-4);
                    return (
                      <div className="space-y-2 bg-[#F6EDE0]/60 rounded-xl p-3">
                        {!isExpanded && visibleComments.length > 4 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedCommentsPostIds((prev) => ({ ...prev, [post.id]: true }))
                            }
                            className="text-[11px] font-semibold text-[#8E1B1B] hover:underline"
                          >
                            {t.community.showMoreComments} ({visibleComments.length})
                          </button>
                        )}
                        {shownComments.map((cm) => {
                          const cmAuthor = members.find((m) => m.id === cm.authorId);
                          return (
                            <div key={cm.id} className="text-xs space-y-0.5">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <strong className="text-[#2A1A14] truncate">
                                    {cmAuthor?.fullName || t.common.memberFallback}
                                  </strong>
                                  {cmAuthor?.isExpert && (
                                    <span className="px-1.5 py-0.5 rounded bg-[#C49A3F]/20 text-[#6F4F0F] text-[10px] font-bold shrink-0">
                                      {t.community.certifiedExpert}
                                    </span>
                                  )}
                                </div>
                                <span
                                  className="text-[#7A675C] tabular-nums shrink-0"
                                  title={formatBaghdadDateTime(cm.createdAt, lang)}
                                >
                                  {formatRelativeBaghdadTime(cm.createdAt, lang)}
                                </span>
                              </div>
                              <p className="text-[#2A1A14]/90 leading-relaxed break-words">{cm.content}</p>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}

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
                      aria-label={t.community.addCommentPlaceholder}
                      value={commentDrafts[post.id] || ''}
                      onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))}
                      placeholder={t.community.addCommentPlaceholder}
                      className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                    />
                    <button
                      type="submit"
                      aria-label={t.common.submit}
                      className="min-w-[44px] min-h-[44px] rounded-xl bg-[#8E1B1B] text-white flex items-center justify-center shrink-0"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </article>
              );
            })
          )}
          {postsHasMore && (
            <button
              type="button"
              disabled={loadingMorePosts}
              onClick={() => void loadMorePosts()}
              className="w-full min-h-[46px] rounded-xl border border-[#E6D8C6] bg-[#FFFDF9] text-xs font-semibold text-[#8E1B1B] hover:border-[#C49A3F] disabled:opacity-60"
            >
              {loadingMorePosts ? t.common.loadingMore : t.common.loadMore}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Ask Expert Form */}
          <form
            onSubmit={handleCreateQuestion}
            className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-[#8E1B1B]">
                <HelpCircle className="w-5 h-5" aria-hidden="true" />
                <h2 className="font-heading text-sm font-bold">{t.community.askHeading}</h2>
              </div>
              {!isExpert && currentMember && (
                <button
                  type="button"
                  onClick={() => navigate({ name: 'profile' })}
                  className="min-h-[36px] px-3 rounded-xl border border-[#C49A3F] bg-[#FDF6E7] text-[11px] font-bold text-[#6F4F0F] hover:bg-[#f6e8cb]"
                >
                  {t.community.requestExpert}
                </button>
              )}
            </div>
            <p className="text-xs text-[#7A675C]">{t.community.askSubtitle}</p>
            <div>
              <label htmlFor="ask-title" className="block text-xs font-medium mb-1">
                {t.community.questionTitleLabel}
              </label>
              <input
                id="ask-title"
                value={qTitle}
                onChange={(e) => {
                  setQTitle(e.target.value);
                  setQError('');
                }}
                placeholder={t.community.questionTitleLabel}
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="ask-details" className="block text-xs font-medium mb-1">
                {t.community.questionDetailsLabel}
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
              {t.community.sendQuestion}
            </button>
          </form>

          {/* Questions List */}
          {visibleQuestions.map((q) => {
            const asker = members.find((m) => m.id === q.authorId);
            const canPickBest = currentMember?.id === q.authorId || roleMode === 'admin';
            const draftAnswer = answerDrafts[q.id] || '';
            return (
              <article key={q.id} className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
                <div>
                  <h3 className="font-heading text-base font-bold text-[#2A1A14]">{q.title}</h3>
                  {q.details && (
                    <p className="text-sm text-[#7A675C] mt-1 leading-relaxed whitespace-pre-line">
                      {q.details}
                    </p>
                  )}
                  <p
                    className="text-xs text-[#7A675C] mt-1.5"
                    title={formatBaghdadDateTime(q.createdAt, lang)}
                  >
                    {t.community.askerLabel}: {asker?.fullName || t.common.memberFallback} · {formatRelativeBaghdadTime(q.createdAt, lang)}
                  </p>
                </div>

                {/* Expert Answers */}
                {q.answers.length === 0 ? (
                  <p className="text-xs text-[#7A675C] bg-[#F6EDE0] rounded-xl p-3">
                    {t.community.waitingForExpert}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {q.answers.map((ans) => {
                      const expert = members.find((m) => m.id === ans.expertId);
                      const isBest = q.bestAnswerId === ans.id;
                      const canEditOrDelete =
                        currentMember?.id === ans.expertId || canModerateAnswers;
                      const isEditingThis = editingAnswerId === ans.id;
                      const displayTime = ans.updatedAt || ans.createdAt;
                      return (
                        <div
                          key={ans.id}
                          className={`p-3.5 rounded-xl border space-y-2 ${
                            isBest
                              ? 'bg-[#FDF6E7] border-[#C49A3F]'
                              : 'bg-[#F6EDE0]/60 border-[#E6D8C6]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2 flex-wrap">
                            <div className="space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-[#2A1A14]">
                                <span>{expert?.fullName || t.community.certifiedExpert}</span>
                                {expert?.isExpert && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#C49A3F]/20 border border-[#C49A3F]/50 text-[#6F4F0F] text-[10px] font-bold">
                                    <ShieldCheck className="w-3 h-3 text-[#8E1B1B]" />
                                    {t.community.certifiedExpert}
                                  </span>
                                )}
                                {expert?.isExpert &&
                                  expert.expertSpecialties &&
                                  expert.expertSpecialties.length > 0 && (
                                    <span className="text-[11px] font-normal text-[#7A675C]">
                                      ({expert.expertSpecialties.join(' · ')})
                                    </span>
                                  )}
                              </div>
                              <div
                                className="text-[11px] text-[#7A675C] tabular-nums"
                                title={formatBaghdadDateTime(displayTime, lang)}
                              >
                                {formatRelativeBaghdadTime(displayTime, lang)}
                                {ans.updatedAt ? ` · ${t.community.editedTag}` : ''}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 flex-wrap">
                              {isBest ? (
                                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#8E1B1B]">
                                  <Award className="w-4 h-4 text-[#C49A3F]" />
                                  {t.community.bestAnswer}
                                </span>
                              ) : (
                                canPickBest && (
                                  <button
                                    type="button"
                                    onClick={() => markBestAnswer(q.id, ans.id)}
                                    className="text-xs font-semibold text-[#8E1B1B] hover:underline"
                                  >
                                    {t.community.markBestAnswer}
                                  </button>
                                )
                              )}
                            </div>
                          </div>

                          {isEditingThis ? (
                            <div className="space-y-2 pt-1">
                              <textarea
                                rows={4}
                                maxLength={1500}
                                aria-label={t.common.edit}
                                value={editAnswerText}
                                onChange={(e) => setEditAnswerText(e.target.value.slice(0, 1500))}
                                className="w-full rounded-xl border border-[#C49A3F] bg-white px-3 py-2 text-sm leading-relaxed"
                              />
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="text-[11px] text-[#7A675C] tabular-nums">
                                  {editAnswerText.length} / 1500
                                </span>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={
                                      savingAnswerId === ans.id || editAnswerText.trim().length < 5
                                    }
                                    onClick={async () => {
                                      setSavingAnswerId(ans.id);
                                      const ok = await updateExpertAnswer(
                                        q.id,
                                        ans.id,
                                        editAnswerText
                                      );
                                      setSavingAnswerId(null);
                                      if (ok) {
                                        setEditingAnswerId(null);
                                        setEditAnswerText('');
                                      }
                                    }}
                                    className="min-h-[38px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold disabled:opacity-50"
                                  >
                                    {t.common.save}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingAnswerId(null);
                                      setEditAnswerText('');
                                    }}
                                    className="min-h-[38px] px-3 rounded-xl border border-[#E6D8C6] bg-white text-xs text-[#7A675C]"
                                  >
                                    {t.common.cancel}
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <p className="text-sm text-[#2A1A14] leading-relaxed whitespace-pre-line break-words">
                              {ans.content}
                            </p>
                          )}

                          {canEditOrDelete && !isEditingThis && (
                            <div className="flex items-center justify-end gap-2 pt-1 border-t border-[#E6D8C6]/60">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingAnswerId(ans.id);
                                  setEditAnswerText(ans.content);
                                  setConfirmDeleteAnswerId(null);
                                }}
                                className="min-h-[34px] px-2.5 rounded-lg border border-[#E6D8C6] bg-white text-[11px] font-semibold text-[#2A1A14] hover:border-[#C49A3F] inline-flex items-center gap-1"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-[#8E1B1B]" />
                                <span>{t.common.edit}</span>
                              </button>
                              {confirmDeleteAnswerId === ans.id ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await deleteExpertAnswer(q.id, ans.id);
                                      setConfirmDeleteAnswerId(null);
                                    }}
                                    className="min-h-[34px] px-2.5 rounded-lg bg-[#8E1B1B] text-white text-[11px] font-bold"
                                  >
                                    {t.common.delete}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteAnswerId(null)}
                                    className="min-h-[34px] px-2 rounded-lg border border-[#E6D8C6] bg-white text-[11px] text-[#7A675C]"
                                  >
                                    {t.common.cancel}
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteAnswerId(ans.id)}
                                  className="min-h-[34px] px-2.5 rounded-lg border border-[#8E1B1B]/30 text-[11px] font-semibold text-[#8E1B1B] hover:bg-[#8E1B1B]/5 inline-flex items-center gap-1"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>{t.common.delete}</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Answer box ONLY for Certified Experts or Super Admin */}
                {isExpert ? (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const txt = draftAnswer.trim();
                      if (txt.length < 5) return;
                      await addExpertAnswer(q.id, txt);
                      setAnswerDrafts((prev) => ({ ...prev, [q.id]: '' }));
                    }}
                    className="space-y-2 pt-2 border-t border-[#E6D8C6]/70"
                  >
                    <textarea
                      rows={4}
                      maxLength={1500}
                      aria-label={q.title}
                      value={draftAnswer}
                      onChange={(e) =>
                        setAnswerDrafts((prev) => ({
                          ...prev,
                          [q.id]: e.target.value.slice(0, 1500),
                        }))
                      }
                      placeholder={t.community.answerPlaceholder}
                      className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3.5 py-2.5 text-sm leading-relaxed"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#7A675C] tabular-nums">
                        {draftAnswer.length} / 1500
                      </span>
                      <button
                        type="submit"
                        disabled={draftAnswer.trim().length < 5}
                        className="min-h-[44px] px-5 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold hover:bg-[#6F1414] disabled:opacity-50"
                      >
                        {t.community.publishAnswer}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                    <p className="text-[11px] text-[#7A675C]">
                      {t.community.expertOnlyNote}
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate({ name: 'profile' })}
                      className="text-[11px] font-bold text-[#8E1B1B] hover:underline"
                    >
                      {t.community.requestExpert}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
