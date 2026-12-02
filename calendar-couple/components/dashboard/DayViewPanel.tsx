"use client";

import { formatEventTimeLabel, formatSelectedDateLabel } from "@/lib/date-utils";
import type { CalendarEvent } from "@/lib/types";
import { DEFAULT_EVENT_COLOR, getEventColorStyle } from "./dashboardShared";

export function DayViewPanel({
  selectedDate,
  events,
  onEdit,
}: {
  selectedDate: string;
  events: CalendarEvent[];
  onEdit: (event: CalendarEvent) => void;
}) {
  return (
    <section className="panel panel-dayview">
      <p className="eyebrow">Day View</p>
      <h2>{formatSelectedDateLabel(selectedDate)} 일정</h2>
      {events.length === 0 ? (
        <p className="empty-text">선택한 날짜에는 아직 등록된 일정이 없어요.</p>
      ) : (
        <div className="event-list compact">
          {events.map((event) => (
            <article className="event-item compact" key={event.id}>
              <div className="event-item-header">
                <div className="event-title-row">
                  <span
                    className="event-color-dot"
                    style={{ backgroundColor: event.color || DEFAULT_EVENT_COLOR }}
                  />
                  <h3>{event.title}</h3>
                </div>
                <span className="time-badge" style={getEventColorStyle(event.color)}>
                  {formatEventTimeLabel(event)}
                </span>
              </div>
              {event.note ? <p className="event-note">{event.note}</p> : null}
              <div className="actions-row">
                <button
                  className="ghost-button"
                  onClick={() => onEdit(event)}
                  type="button"
                >
                  수정
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
