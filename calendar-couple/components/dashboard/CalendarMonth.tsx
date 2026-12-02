"use client";

import type { ReactNode } from "react";
import {
  buildCalendarDays,
  compareCalendarEvents,
  formatEventTimeLabel,
  formatMonthLabel,
  isSameDay,
  toDateInputValue,
} from "@/lib/date-utils";
import { getHolidayLabel } from "@/lib/holiday-utils";
import type { CalendarEvent } from "@/lib/types";
import { getDateToneClass, getEventColorStyle } from "./dashboardShared";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

type CalendarMonthProps = {
  currentMonth: Date;
  events: CalendarEvent[];
  selectedDate: string;
  quickAddOpen: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onSelectDate: (date: string) => void;
  onToggleQuickAdd: () => void;
  quickAddContent: ReactNode;
};

export function CalendarMonth({
  currentMonth,
  events,
  selectedDate,
  quickAddOpen,
  onPrevious,
  onNext,
  onSelectDate,
  onToggleQuickAdd,
  quickAddContent,
}: CalendarMonthProps) {
  const days = buildCalendarDays(currentMonth);
  const today = new Date();

  return (
    <section className="calendar-card">
      <div className="calendar-header">
        <div>
          <p className="eyebrow">Shared Calendar</p>
          <h2>{formatMonthLabel(currentMonth)}</h2>
          <p className="helper-text">
            날짜를 누르면 바로 그 날짜 기준으로 Quick Add 창이 열려요.
          </p>
        </div>
        <div className="actions-row calendar-actions">
          <button className="ghost-button" onClick={onToggleQuickAdd} type="button">
            {quickAddOpen ? "Quick Add 닫기" : "Quick Add 열기"}
          </button>
          <button className="ghost-button" onClick={onPrevious} type="button">
            이전 달
          </button>
          <button className="ghost-button" onClick={onNext} type="button">
            다음 달
          </button>
        </div>
      </div>

      <div className="calendar-shell">
        {quickAddOpen ? <div className="quick-add-popover">{quickAddContent}</div> : null}

        <div className="calendar-grid">
          {WEEKDAYS.map((weekday, index) => {
            const toneClass = index === 0 ? "sunday" : index === 6 ? "saturday" : "";
            return (
              <div className={`weekday ${toneClass}`.trim()} key={weekday}>
                {weekday}
              </div>
            );
          })}

          {days.map((day) => {
            const dayEvents = events
              .filter((event) => isSameDay(event.date, day))
              .sort(compareCalendarEvents);
            const holidayLabel = getHolidayLabel(day);
            const isSelected = isSameDay(day, selectedDate);
            const dateToneClass = getDateToneClass(day);
            const classNames = [
              "day-cell",
              day.getMonth() !== currentMonth.getMonth() ? "muted" : "",
              isSameDay(day, today) ? "today" : "",
              isSelected ? "selected" : "",
            ]
              .filter(Boolean)
              .join(" ");

            return (
              <button
                className={classNames}
                key={day.toISOString()}
                onClick={() => onSelectDate(toDateInputValue(day))}
                type="button"
              >
                <span className="day-cell-header">
                  <span className={`day-number ${dateToneClass}`.trim()}>{day.getDate()}</span>
                </span>
                {holidayLabel ? <span className="holiday-label">{holidayLabel}</span> : null}
                <div className="day-events">
                  {dayEvents.slice(0, 3).map((event) => (
                    <div
                      className="event-pill"
                      key={event.id}
                      style={getEventColorStyle(event.color)}
                      title={event.title}
                    >
                      <span className="event-pill-time">{formatEventTimeLabel(event)}</span>
                      <span className="event-pill-title">{event.title}</span>
                    </div>
                  ))}
                  {dayEvents.length > 3 ? (
                    <div className="event-pill more">+{dayEvents.length - 3}개 더 보기</div>
                  ) : null}
                </div>
                {/*
                  모바일 전용 점 요약. day-events와 함께 항상 렌더하고
                  CSS 미디어쿼리로 둘 중 하나만 노출한다(하이드레이션 안전).
                  상세 내용은 날짜를 눌러 Day View에서 확인.
                */}
                <div className="day-dots">
                  {dayEvents.slice(0, 4).map((event) => (
                    <span
                      className="day-dot"
                      key={event.id}
                      style={getEventColorStyle(event.color)}
                    />
                  ))}
                  {dayEvents.length > 4 ? <span className="day-dot more" /> : null}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
