import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Route } from '../+types/root';
import type { Blog, Comment, List, User } from '~/types/types';
import { generateHTML } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Highlight from '@tiptap/extension-highlight';
import TextAlign from '@tiptap/extension-text-align';
import { ListItem } from '@tiptap/extension-list';
import Image from '@tiptap/extension-image';
import { useUser } from '~/context/userContext';
import {
  Bookmark,
  CirclePlusIcon,
  CircleXIcon,
  MessageSquare,
  SendIcon,
  Share2,
  ThumbsUp,
  X,
} from 'lucide-react';
import gsap from 'gsap';
import getAllList from '~/apiCalls/list/getAllLists';
import AddToList from '~/apiCalls/list/addToList';
import RemoveFromList from '~/apiCalls/list/removeFromList';
import logEvent from '~/utils/logEvent';
import Sidebar from '~/components/Sidebar';
import { Skeleton } from '~/components/SkeletonLoader';

const API_URL = import.meta.env.VITE_API_URL;

const formatCompactNumber = (value: number) => {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}m`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return value.toString();
};

const formatReadTime = (blog?: Blog) => {
  const textLength = JSON.stringify(blog?.content ?? {}).length + (blog?.summary?.length ?? 0);
  const minutes = Math.max(1, Math.round(textLength / 900));
  return `${minutes} min read`;
};

export default function BlogPost({ params }: Route.ComponentProps) {
  const { user } = useUser();

  const [blog, setBlog] = useState<Blog>();
  const [blogUser, setBlogUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [comments, setComments] = useState<Comment[]>([]);
  const [comment, setComment] = useState('');
  const [like, setLike] = useState(false);
  const [noLikes, setNoLikes] = useState(0);
  const [listModal, setListModal] = useState(false);
  const [usersLists, setUsersLists] = useState<List[]>([]);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const commentsPanel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let lastActivity = Date.now();

    const updateActivity = () => {
      lastActivity = Date.now();
    };

    const activityInterval = setInterval(async () => {
      if (Date.now() - lastActivity < 60000 && blog) {
        await fetch(`${API_URL}/userAction`, {
          method: 'post',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'include',
          body: JSON.stringify({ action: 'view', blog }),
        });
      }
    }, 30000);

    window.addEventListener('mousemove', updateActivity);
    window.addEventListener('keydown', updateActivity);
    window.addEventListener('scroll', updateActivity);

    return () => {
      window.removeEventListener('mousemove', updateActivity);
      window.removeEventListener('keydown', updateActivity);
      window.removeEventListener('scroll', updateActivity);
      clearInterval(activityInterval);
    };
  }, [blog]);

  useEffect(() => {
    if (blog?._id) {
      logEvent('view_blog', {
        postId: blog._id,
      });
    }
  }, [blog]);

  useEffect(() => {
    const getBlog = async () => {
      setIsLoading(true);

      try {
        const response = await fetch(`${API_URL}/posts/${params.id}`, {
          method: 'post',
          credentials: 'include',
        });

        if (!response.ok) {
          throw new Error('Failed to load blog post');
        }

        const data = await response.json();
        setBlog(data);
        setComments(data.comments || []);

        const userResponse = await fetch(`${API_URL}/users/${data.user}`, {
          method: 'get',
          credentials: 'include',
        });

        if (userResponse.ok) {
          const userData = await userResponse.json();
          setBlogUser(userData);
        }

        if (user?._id) {
          const lists = await getAllList(user._id);
          setUsersLists(lists);
        }
      } catch (error) {
        console.error('Error loading blog post:', error);
        window.location.href = '/dashboard';
      } finally {
        setIsLoading(false);
      }
    };

    getBlog();
  }, [params.id, user]);

  useEffect(() => {
    if (!blog || !user?._id) return;

    const isLiked = blog.likes.some((likedUser: User | string) => {
      const likeId = typeof likedUser === 'string' ? likedUser : likedUser._id;
      return likeId === user._id;
    });

    setLike(isLiked);
    setNoLikes(blog.likes.length);
  }, [blog, user]);

  const html = useMemo(
    () =>
      blog
        ? generateHTML(blog.content, [
            StarterKit.configure({
              bulletList: {
                HTMLAttributes: {
                  class: 'list-disc ml-6',
                },
              },
              orderedList: {
                HTMLAttributes: {
                  class: 'list-decimal ml-6',
                },
              },
              blockquote: {
                HTMLAttributes: {
                  class: 'blog-post-quote',
                },
              },
            }),
            TextAlign.configure({
              types: ['heading', 'paragraph'],
            }),
            ListItem,
            Highlight,
            Image,
          ])
        : '',
    [blog]
  );

  const handleLike = async () => {
    if (!blog?._id) return;

    const method = like ? 'delete' : 'put';
    const res = await fetch(`${API_URL}/users/like/${blog._id}`, {
      method,
      credentials: 'include',
    });

    if (!res.ok) return;

    setLike(!like);
    setNoLikes((prev) => (like ? prev - 1 : prev + 1));
  };

  const addComment = async () => {
    if (!comment.trim() || !blog?._id) return;

    const response = await fetch(`${API_URL}/comments/${blog._id}`, {
      method: 'post',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        comment,
        replyTo: null,
      }),
    });

    if (!response.ok) return;

    const data = await response.json();
    setComments((prev) => [...prev, data]);
    setComment('');
  };

  const openCommentsPanel = () => {
    setCommentsOpen(true);
    gsap.to(commentsPanel.current, {
      x: '0%',
      duration: 0.45,
      ease: 'power3.out',
    });
  };

  const closeCommentsPanel = () => {
    gsap.to(commentsPanel.current, {
      x: '100%',
      duration: 0.38,
      ease: 'power3.inOut',
      onComplete: () => setCommentsOpen(false),
    });
  };

  const publishedDate = blog?.releaseDate
    ? new Date(blog.releaseDate).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : '';

  const categoryLabel = blog?.community?.title || blog?.categories?.[0] || 'Gaming';

  if (isLoading || !blog) {
    return (
      <div className="min-h-screen">
        <div className="grid xl:grid-cols-[auto_minmax(0,1fr)]">
          <Sidebar />
          <div className="px-6 py-8 xl:px-10">
            <div className="mx-auto flex max-w-[1180px] flex-col gap-6">
              <div className="flex gap-3">
                <Skeleton width={92} height={28} />
                <Skeleton width={100} height={28} />
              </div>
              <Skeleton width="80%" height={70} />
              <Skeleton width="100%" height={70} />
              <Skeleton width="100%" height={420} rounded />
              <Skeleton width="100%" height={18} />
              <Skeleton width="95%" height={18} />
              <Skeleton width="88%" height={18} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div id="blog-post" className="min-h-screen">
      <div className="grid xl:grid-cols-[auto_minmax(0,1fr)]">
        <Sidebar />

        <main className="px-6 pb-16 pt-7 xl:px-10 xl:pt-9">
          <article className="mx-auto max-w-[1180px]">
            <div className="mb-6 flex items-center gap-4 text-[1rem] font-semibold text-[#6e6b78]">
              <span className="inline-flex bg-[#fed023] px-3 py-1 text-[0.92rem] font-extrabold uppercase tracking-[0.08em] text-[#2e2e32]">
                {categoryLabel}
              </span>
              <span>{formatReadTime(blog)}</span>
            </div>

            <h1 className="max-w-[14ch] text-[4rem] font-extrabold leading-[0.96] tracking-[-0.08em] text-[#2e2e32] xl:text-[4.8rem]">
              {blog.title}
            </h1>

            <div className="mt-7 border-y border-[#e7e1eb] py-7">
              <div className="flex flex-col justify-between gap-6 xl:flex-row xl:items-center">
                <button
                  type="button"
                  className="flex items-center gap-4 text-left"
                  onClick={() => {
                    if (blogUser?._id) {
                      window.location.href = `/profile/${blogUser._id}`;
                    }
                  }}
                >
                  <div className="h-[48px] w-[48px] overflow-hidden rounded-[0.9rem]">
                    <img
                      src={blogUser?.picture || '/Images/HomePage/profilePicture.jpg'}
                      alt={blogUser?.name || 'Author'}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div>
                    <div className="text-[1.12rem] font-extrabold text-[#b24428]">{blogUser?.name}</div>
                    <div className="text-[0.98rem] font-medium text-[#7a7784]">{publishedDate}</div>
                  </div>
                </button>

                <div className="flex flex-wrap items-center gap-6 text-[1.2rem] font-extrabold text-[#2e2e32]">
                  <button
                    type="button"
                    className="flex items-center gap-3"
                    onClick={handleLike}
                    aria-pressed={like}
                  >
                    <span className="flex h-[44px] w-[44px] items-center justify-center rounded-[1rem] bg-[#f6e8ea] text-[#c0462b]">
                      <ThumbsUp size={20} className={like ? 'fill-current' : ''} />
                    </span>
                    {formatCompactNumber(noLikes)}
                  </button>

                  <button
                    type="button"
                    className="flex items-center gap-3"
                    onClick={openCommentsPanel}
                  >
                    <span className="flex h-[44px] w-[44px] items-center justify-center rounded-[1rem] bg-[#d8f4dc] text-[#267f43]">
                      <MessageSquare size={20} />
                    </span>
                    {formatCompactNumber(comments.length)}
                  </button>

                  <button type="button" className="text-[#2e2e32]/70">
                    <Share2 size={20} />
                  </button>

                  <div className="relative">
                    <button
                      type="button"
                      className="text-[#2e2e32]/70"
                      onClick={() => setListModal(!listModal)}
                    >
                      <Bookmark
                        size={20}
                        className={
                          usersLists.some((list) => list.blogs?.some((savedBlog) => savedBlog._id === blog._id))
                            ? 'fill-current'
                            : ''
                        }
                      />
                    </button>

                    {listModal && (
                      <div className="absolute right-0 top-[calc(100%+16px)] z-30 w-[260px] border-[4px] border-[#2e2e32] bg-white p-4 shadow-[8px_8px_0_rgba(46,46,50,0.12)]">
                        <div className="mb-3 text-[0.95rem] font-extrabold uppercase tracking-[0.08em] text-[#2e2e32]">
                          Save To Collection
                        </div>
                        <div className="flex flex-col gap-3">
                          {usersLists.length > 0 ? (
                            usersLists.map((list) => {
                              const exists = list.blogs?.some((savedBlog) => savedBlog._id === blog._id);

                              return (
                                <div key={list._id} className="flex items-center justify-between gap-3">
                                  <span className="truncate font-semibold text-[#2e2e32]">{list.name}</span>
                                  {exists ? (
                                    <button
                                      type="button"
                                      className="icon-button"
                                      onClick={async () => {
                                        await RemoveFromList(list._id, blog._id);
                                        const updated = await getAllList(user?._id || null);
                                        setUsersLists(updated);
                                      }}
                                    >
                                      <CircleXIcon size={16} />
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      className="icon-button"
                                      onClick={async () => {
                                        await AddToList(list._id, blog._id);
                                        const updated = await getAllList(user?._id || null);
                                        setUsersLists(updated);
                                      }}
                                    >
                                      <CirclePlusIcon size={16} />
                                    </button>
                                  )}
                                </div>
                              );
                            })
                          ) : (
                            <div className="text-sm text-[#7a7784]">No collections yet.</div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {blog.coverImage && (
              <div className="mt-8 overflow-hidden border-[4px] border-[#2e2e32] bg-white">
                <img
                  src={blog.coverImage}
                  alt={blog.title}
                  className="h-[340px] w-full object-cover md:h-[460px]"
                />
              </div>
            )}

            {blog.summary && (
              <div className="mt-12 max-w-[54ch] text-[1.18rem] font-medium leading-[1.7] text-[#3b3b43] xl:text-[1.28rem]">
                {blog.summary}
              </div>
            )}

            <div className="blog-post-content mt-12 max-w-[920px] text-[#2e2e32]">
              <div dangerouslySetInnerHTML={{ __html: html }} />
            </div>
          </article>
        </main>
      </div>

      <button
        type="button"
        className="fixed bottom-8 right-8 z-40 flex h-[58px] w-[58px] items-center justify-center border-[4px] border-[#2e2e32] bg-white shadow-[6px_6px_0_rgba(46,46,50,0.12)] transition-transform hover:translate-y-[2px]"
        onClick={openCommentsPanel}
        aria-label="Open comments"
      >
        <MessageSquare size={24} className="text-[#6e6b78]" />
      </button>

      <aside
        ref={commentsPanel}
        className="fixed right-0 top-0 z-50 flex h-screen w-[420px] max-w-[92vw] translate-x-full flex-col border-l-[4px] border-[#2e2e32] bg-[#f8f5fb] shadow-[-10px_0_40px_rgba(46,46,50,0.14)]"
      >
        <div className="flex items-center justify-between border-b border-[#e7e1eb] px-6 py-5">
          <h3 className="text-[1.4rem] font-extrabold tracking-[-0.04em] text-[#2e2e32]">
            Comments ({comments.length})
          </h3>
          <button type="button" className="icon-button" onClick={closeCommentsPanel}>
            <X size={18} />
          </button>
        </div>

        <div className="border-b border-[#e7e1eb] px-6 py-5">
          <div className="flex gap-3">
            <input
              className="form-input flex-1 bg-white"
              placeholder="What are your thoughts?"
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  addComment();
                }
              }}
            />
            <button type="button" className="primary-btn" onClick={addComment}>
              <SendIcon size={16} />
            </button>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-6 py-6">
          {comments.length > 0 ? (
            comments.map((entry) => (
              <div key={entry._id} className="border-b border-[#ebe5ee] pb-5 last:border-b-0">
                <div className="mb-3 flex items-center gap-3">
                  <img
                    src={entry.user.picture}
                    alt={entry.user.name}
                    className="h-10 w-10 rounded-full object-cover"
                  />
                  <div>
                    <div className="font-extrabold text-[#2e2e32]">{entry.user.name}</div>
                    <div className="text-sm text-[#7a7784]">
                      {entry.createdAt ? new Date(entry.createdAt).toLocaleDateString() : 'Just now'}
                    </div>
                  </div>
                </div>
                <p className="text-[1rem] leading-7 text-[#3b3b43]">{entry.comment}</p>
              </div>
            ))
          ) : (
            <div className="py-10 text-center text-[#7a7784]">No comments yet. Start the conversation.</div>
          )}
        </div>
      </aside>
    </div>
  );
}
