"use client";

import { useState } from "react";
import type { ReviewAuthor, TripReview } from "@/lib/types";

interface Props {
  reviews: TripReview[];
  myAuthor: ReviewAuthor | null;
  names: { one: string; two: string };
  onPickMe: (author: ReviewAuthor) => void;
  onSave: (author: ReviewAuthor, payload: { rating: number; content: string }) => Promise<void>;
  onDelete: (reviewId: string) => Promise<void>;
}

function Stars({ value, onChange }: { value: number; onChange?: (v: number) => void }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={!onChange}
          onClick={() => onChange?.(star)}
          className="text-base leading-none disabled:cursor-default"
          style={{ color: value >= star ? "#6366F1" : "#E2E8F0" }}
          aria-label={`${star}점`}
        >
          ★
        </button>
      ))}
    </div>
  );
}

export default function TripReviews({ reviews, myAuthor, names, onPickMe, onSave, onDelete }: Props) {
  const [editing, setEditing] = useState(false);
  const [rating, setRating] = useState(0);
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);

  const byAuthor = (a: ReviewAuthor) => reviews.find((r) => r.author === a);

  const startEdit = () => {
    const mine = myAuthor ? byAuthor(myAuthor) : undefined;
    setRating(mine?.rating ?? 0);
    setContent(mine?.content ?? "");
    setEditing(true);
  };

  const submit = async () => {
    if (!myAuthor || rating === 0) return;
    setBusy(true);
    try {
      await onSave(myAuthor, { rating, content: content.trim() });
      setEditing(false);
    } finally {
      setBusy(false);
    }
  };

  const renderSlot = (author: ReviewAuthor) => {
    const review = byAuthor(author);
    const isMine = author === myAuthor;
    return (
      <div key={author} className="rounded-xl bg-gray-50 p-3">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs font-semibold text-gray-500">
            {names[author]}
            {isMine && " (나)"}
          </span>
          {review && <Stars value={review.rating} />}
        </div>
        {isMine && editing ? (
          <div className="space-y-2">
            <Stars value={rating} onChange={setRating} />
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={3}
              placeholder="이번 여행은 어땠나요?"
              className="w-full text-sm border border-gray-200 rounded-lg p-2 outline-none focus:border-indigo-400"
            />
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={submit}
                disabled={busy || rating === 0}
                className="text-xs px-3 py-1 bg-indigo-500 text-white rounded-lg disabled:opacity-40"
              >
                저장
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="text-xs px-3 py-1 bg-gray-100 text-gray-600 rounded-lg"
              >
                취소
              </button>
            </div>
          </div>
        ) : review ? (
          <>
            <p className="text-sm text-gray-700 whitespace-pre-wrap">{review.content || "(내용 없음)"}</p>
            {isMine && (
              <div className="flex gap-2 mt-1.5">
                <button type="button" onClick={startEdit} className="text-xs text-indigo-500">
                  수정
                </button>
                <button
                  type="button"
                  onClick={() => void onDelete(review.id)}
                  className="text-xs text-red-400"
                >
                  삭제
                </button>
              </div>
            )}
          </>
        ) : isMine ? (
          <button type="button" onClick={startEdit} className="text-xs text-indigo-500">
            + 내 후기 쓰기
          </button>
        ) : (
          <p className="text-xs text-gray-400">아직 작성 전이에요</p>
        )}
      </div>
    );
  };

  return (
    <div className="mt-4 border-t border-gray-100 pt-3">
      <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">✍️ 우리의 후기</p>
      {!myAuthor ? (
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <span>나는</span>
          <button type="button" onClick={() => onPickMe("one")} className="px-2 py-1 bg-indigo-50 text-indigo-600 rounded-lg">
            {names.one}
          </button>
          <button type="button" onClick={() => onPickMe("two")} className="px-2 py-1 bg-indigo-50 text-indigo-600 rounded-lg">
            {names.two}
          </button>
        </div>
      ) : (
        <div className="space-y-2">{(["one", "two"] as const).map(renderSlot)}</div>
      )}
    </div>
  );
}
