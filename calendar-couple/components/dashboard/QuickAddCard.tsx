"use client";

import { formatSelectedDateLabel } from "@/lib/date-utils";
import { TIME_OPTIONS } from "./dashboardShared";

const EVENT_COLORS = [
  { label: "Coral", value: "#d2644a" },
  { label: "Rose", value: "#d94f70" },
  { label: "Sky", value: "#4d8df7" },
  { label: "Mint", value: "#3cae8f" },
  { label: "Amber", value: "#d99524" },
  { label: "Violet", value: "#7d63d3" },
];

type QuickAddCardProps = {
  roomCode: string;
  isEditing: boolean;
  isSubmitting: boolean;
  title: string;
  date: string;
  note: string;
  color: string;
  allDay: boolean;
  startTime: string;
  endTime: string;
  endTimeOptions: string[];
  onTitleChange: (value: string) => void;
  onDateChange: (value: string) => void;
  onNoteChange: (value: string) => void;
  onColorChange: (value: string) => void;
  onAllDayChange: (checked: boolean) => void;
  onStartTimeChange: (value: string) => void;
  onEndTimeChange: (value: string) => void;
  onSubmit: () => void;
  onClose: () => void;
};

export function QuickAddCard({
  roomCode,
  isEditing: isEditingEvent,
  isSubmitting: isCreatingEvent,
  title,
  date,
  note,
  color,
  allDay,
  startTime,
  endTime,
  endTimeOptions,
  onTitleChange,
  onDateChange,
  onNoteChange,
  onColorChange,
  onAllDayChange,
  onStartTimeChange,
  onEndTimeChange,
  onSubmit,
  onClose,
}: QuickAddCardProps) {
  return (
    <section className="quick-add-card">
      <div className="quick-add-header">
        <div>
          <p className="eyebrow">Quick Add</p>
          <h3>
            {formatSelectedDateLabel(date)}{" "}
            {isEditingEvent ? "일정 수정" : "일정 만들기"}
          </h3>
        </div>
        <button
          aria-label={isEditingEvent ? "일정 수정 창 닫기" : "Quick Add 닫기"}
          className="ghost-button quick-add-close"
          onClick={onClose}
          type="button"
        >
          닫기
        </button>
      </div>

      <p className="helper-text quick-add-helper">
        {isEditingEvent
          ? "기존 일정 내용을 바로 수정하고 저장할 수 있어요."
          : "날짜를 바꾸지 않고 바로 메모까지 입력할 수 있는 미니 창이에요."}
      </p>

      <div className="field-grid">
        <div className="field">
          <label htmlFor="eventTitle">일정 제목</label>
          <input
            id="eventTitle"
            maxLength={60}
            onChange={(event) => onTitleChange(event.target.value)}
            placeholder="예: 저녁 데이트"
            value={title}
          />
        </div>

        <div className="field">
          <label htmlFor="eventDate">날짜</label>
          <input
            id="eventDate"
            onChange={(event) => onDateChange(event.target.value)}
            type="date"
            value={date}
          />
        </div>

        <div className="field">
          <label>색상</label>
          <div className="color-picker">
            {EVENT_COLORS.map((eventColor) => (
              <button
                aria-label={`${eventColor.label} color`}
                className={`color-swatch ${color === eventColor.value ? "active" : ""}`}
                key={eventColor.value}
                onClick={() => onColorChange(eventColor.value)}
                style={{ backgroundColor: eventColor.value }}
                type="button"
              />
            ))}
          </div>
        </div>

        <label className="checkbox-row" htmlFor="eventAllDay">
          <input
            checked={allDay}
            id="eventAllDay"
            onChange={(event) => onAllDayChange(event.target.checked)}
            type="checkbox"
          />
          <span>종일 일정</span>
        </label>

        {!allDay ? (
          <div className="field-grid two-col">
            <div className="field">
              <label htmlFor="eventStartTime">시작 시간</label>
              <select
                id="eventStartTime"
                onChange={(event) => onStartTimeChange(event.target.value)}
                value={startTime}
              >
                <option value="">선택</option>
                {TIME_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="eventEndTime">종료 시간</label>
              <select
                disabled={!startTime}
                id="eventEndTime"
                onChange={(event) => onEndTimeChange(event.target.value)}
                value={endTime}
              >
                <option value="">{startTime ? "선택" : "시작 시간 먼저"}</option>
                {endTimeOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ) : null}

        <div className="field">
          <label htmlFor="eventNote">메모</label>
          <textarea
            id="eventNote"
            maxLength={300}
            onChange={(event) => onNoteChange(event.target.value)}
            placeholder="장소, 준비물, 같이 기억하고 싶은 내용을 적어 보세요."
            value={note}
          />
        </div>
      </div>

      <div className="actions-row">
        <button
          className="primary-button"
          disabled={!roomCode || isCreatingEvent}
          onClick={onSubmit}
          type="button"
        >
          {isCreatingEvent
            ? isEditingEvent
              ? "수정 중..."
              : "추가 중..."
            : isEditingEvent
              ? "일정 수정"
              : "일정 추가"}
        </button>
        {isEditingEvent ? (
          <button className="ghost-button" onClick={onClose} type="button">
            취소
          </button>
        ) : null}
      </div>
    </section>
  );
}
