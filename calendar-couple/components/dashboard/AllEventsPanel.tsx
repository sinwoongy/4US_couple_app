"use client";

import { formatDateLabel, formatEventTimeLabel } from "@/lib/date-utils";
import type { CalendarEvent } from "@/lib/types";
import { DEFAULT_EVENT_COLOR } from "./dashboardShared";

export function AllEventsPanel({
  coupleTitle,
  events,
  confirmingDeleteId,
  deletingEventId,
  onEdit,
  onRequestDelete,
  onCancelDelete,
  onDelete,
}: {
  coupleTitle: string;
  events: CalendarEvent[];
  confirmingDeleteId: string | null;
  deletingEventId: string | null;
  onEdit: (event: CalendarEvent) => void;
  onRequestDelete: (eventId: string) => void;
  onCancelDelete: () => void;
  onDelete: (eventId: string) => void;
}) {
  return (
    <section className="panel panel-allevents">
      <p className="eyebrow">Shared Events</p>
      <h2>{coupleTitle}의 전체 일정</h2>

      {events.length === 0 ? (
        <p className="empty-text">
          아직 등록된 일정이 없어요. 달력에서 날짜를 눌러 첫 일정을 추가해 보세요.
        </p>
      ) : (
        <div className="event-list">
          {events.map((event) => (
            <article className="event-item" key={event.id}>
              <div className="event-item-header">
                <div>
                  <div className="event-title-row">
                    <span
                      className="event-color-dot"
                      style={{ backgroundColor: event.color || DEFAULT_EVENT_COLOR }}
                    />
                    <h3>{event.title}</h3>
                  </div>
                  <p className="event-meta">
                    {formatDateLabel(event.date)} · {formatEventTimeLabel(event)}
                  </p>
                </div>
                <button
                  className="ghost-button"
                  onClick={() => onEdit(event)}
                  type="button"
                >
                  수정
                </button>
                {confirmingDeleteId === event.id ? (
                  <div className="delete-confirm" role="group" aria-label="일정 삭제 확인">
                    <span>정말 삭제할까요?</span>
                    <button
                      className="danger-button"
                      onClick={() => onDelete(event.id)}
                      type="button"
                    >
                      삭제
                    </button>
                    {/* 포커스는 안전한 쪽(취소)에 — Enter 연타로 지워지지 않게 */}
                    <button
                      className="ghost-button"
                      onClick={onCancelDelete}
                      type="button"
                      autoFocus
                    >
                      취소
                    </button>
                  </div>
                ) : (
                  <button
                    className="ghost-button"
                    disabled={deletingEventId === event.id}
                    onClick={() => onRequestDelete(event.id)}
                    type="button"
                  >
                    {deletingEventId === event.id ? "삭제 중..." : "삭제"}
                  </button>
                )}
              </div>
              {event.note ? <p className="event-note">{event.note}</p> : null}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
