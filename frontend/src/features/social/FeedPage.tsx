import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Bookmark, Gamepad2, Sparkles, UserCheck } from "lucide-react";
import { nexoraApi } from "../../api/nexora";
import { PageTransition } from "../../components/motion/MotionPrimitives";
import { LinkedInPostCard, LinkedInPostComposer } from "../../components/social/LinkedInSocial";
import { Card, EmptyState, SkeletonBlock } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { useAppStore } from "../../store/useAppStore";
import { MEMBER_ROLE_CODES } from "../../types";

export const FeedPage: React.FC = () => {
  const { user } = useAuth();
  const { activeFeedFilter, setActiveFeedFilter } = useAppStore();
  const [postTypeFilter, setPostTypeFilter] = useState("");
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [includeMine, setIncludeMine] = useState(false);

  const { data: feedData, isLoading } = useQuery({
    queryKey: ["social-feed", activeFeedFilter, postTypeFilter, includeMine],
    queryFn: () =>
      nexoraApi
        .feed({
          ...(includeMine ? {} : { exclude_self: "true" }),
          ...(activeFeedFilter ? { hashtag: activeFeedFilter } : {}),
          ...(postTypeFilter ? { post_type: postTypeFilter } : {}),
        })
        .then((r) => r.data.results),
    enabled: !showSavedOnly,
  });

  const { data: savedPosts, isLoading: savedLoading } = useQuery({
    queryKey: ["social-feed", "bookmarks"],
    queryFn: () => nexoraApi.bookmarkedPosts().then((r) => r.data),
    enabled: showSavedOnly,
  });

  const { data: trending } = useQuery({
    queryKey: ["trending-hashtags"],
    queryFn: () => nexoraApi.trendingHashtags().then((r) => r.data),
  });

  const isMember = user ? MEMBER_ROLE_CODES.includes(user.role_code) : true;
  const postsToShow = showSavedOnly ? savedPosts : feedData;
  const loadingFeed = showSavedOnly ? savedLoading : isLoading;

  return (
    <PageTransition className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Rail: LinkedIn-style Mini Profile Card */}
      <div className="lg:col-span-3 space-y-4">
        <Card className="overflow-hidden">
          <div className="h-16 bg-gradient-to-r from-navy-900 via-indigo-700 to-teal-600" />
          <div className="px-4 pb-4 -mt-7">
            <div className="h-14 w-14 rounded-full bg-white border-4 border-white shadow flex items-center justify-center font-bold text-indigo-700 text-lg">
              {String(user?.full_name || "NX").slice(0, 2).toUpperCase()}
            </div>
            <Link to="/profile" className="block font-bold text-slate-900 mt-2 hover:text-indigo-600">
              {user?.full_name}
            </Link>
            <p className="text-xs text-slate-500">
              {String(user?.role_code || "").replace(/_/g, " ")}
            </p>
            <div className="mt-4 pt-3 border-t border-slate-100 space-y-2 text-xs font-medium">
              <Link to="/profile" className="flex items-center gap-2 text-slate-700 hover:text-indigo-600">
                <UserCheck className="h-4 w-4 text-indigo-600" /> My Profile & Create Post
              </Link>
              <Link
                to={isMember ? "/smartmatch" : "/app/smartmatch"}
                className="flex items-center gap-2 text-slate-700 hover:text-indigo-600"
              >
                <Sparkles className="h-4 w-4 text-teal-600" />
                {isMember ? "SmartMatch Jobs" : "SmartMatch Talent"}
              </Link>
              <button
                onClick={() => setShowSavedOnly((v) => !v)}
                className={`flex items-center gap-2 w-full text-left ${
                  showSavedOnly ? "text-amber-700 font-bold" : "text-slate-700 hover:text-indigo-600"
                }`}
              >
                <Bookmark className="h-4 w-4 text-amber-600" />
                {showSavedOnly ? "Viewing Saved Posts" : "Saved Posts"}
              </button>
            </div>
          </div>
        </Card>
      </div>

      {/* Center Column: LinkedIn Composer + Feed */}
      <div className="lg:col-span-6 space-y-4">
        <LinkedInPostComposer title="Share an Update" />

        {/* Format Filter Bar */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {[
              ["", "All Updates"],
              ["IMAGE", "Images"],
              ["VIDEO", "Videos"],
              ["DOCUMENT", "Documents"],
              ["POLL", "Polls"],
              ["JOB_SHARE", "Jobs"],
              ["PROJECT", "Projects"],
            ].map(([code, label]) => (
              <button
                key={code}
                onClick={() => {
                  setShowSavedOnly(false);
                  setPostTypeFilter(code);
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                  !showSavedOnly && postTypeFilter === code
                    ? "bg-slate-900 text-white"
                    : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            onClick={() => setIncludeMine((v) => !v)}
            className="px-3 py-1.5 rounded-full border border-slate-200 bg-white text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
          >
            {includeMine ? "Showing All (Inc. Mine)" : "Posts by Others Only"}
          </button>
        </div>

        {activeFeedFilter && (
          <div className="flex items-center justify-between px-4 py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-xs">
            <span>
              Filtering feed by <strong>#{activeFeedFilter}</strong>
            </span>
            <button onClick={() => setActiveFeedFilter("")} className="font-semibold text-indigo-700">
              Clear
            </button>
          </div>
        )}

        {loadingFeed ? (
          <div className="space-y-4">
            <SkeletonBlock className="h-44" />
            <SkeletonBlock className="h-44" />
          </div>
        ) : !postsToShow?.length ? (
          <EmptyState
            title="No posts match this filter yet"
            description="Share an update with photos, videos, documents, polls, or job announcements above."
          />
        ) : (
          <div className="space-y-4">
            {postsToShow.map((post: any) => (
              <LinkedInPostCard
                key={post.id}
                post={post}
                onHashtagClick={(tag) => setActiveFeedFilter(tag)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Right Rail: Trending & Cross-Role Highlights */}
      <div className="lg:col-span-3 space-y-4">
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Trending Topics</h2>
          {!trending?.length ? (
            <p className="text-xs text-slate-500">Hashtags from community posts appear here.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {trending.map((t) => (
                <button
                  key={t.name}
                  onClick={() => {
                    setShowSavedOnly(false);
                    setActiveFeedFilter(t.name);
                  }}
                  className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-xs font-medium"
                >
                  #{t.name} ({t.count})
                </button>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-2 bg-gradient-to-br from-indigo-50/70 to-teal-50/60 border-indigo-100">
          <h3 className="text-sm font-bold text-slate-900">One Unified Network</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Your Home feed highlights updates shared by other professionals, mentors, and recruiters across NEXORA. Your own posts appear in your Profile Activity.
          </p>
          <Link
            to="/profile"
            className="inline-block text-xs font-semibold text-indigo-700 hover:underline pt-1"
          >
            View My Posts on Profile →
          </Link>
        </Card>

        {isMember && (
          <Card className="p-5 space-y-2.5 border-amber-200 bg-amber-50/50">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Gamepad2 className="h-4 w-4 text-amber-600" /> Daily Brain Games
            </h3>
            <p className="text-xs text-slate-600">
              Take a 2-minute break with Tech Pinpoint, 4×4 Logic Matrix, and Algo Zip puzzles!
            </p>
            <Link
              to="/candidate/games"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
            >
              Play Puzzles →
            </Link>
          </Card>
        )}
      </div>
    </PageTransition>
  );
};
