"use client";

import { useMemo, useState } from "react";
import {
  compareCalendarEvents,
  formatSelectedDateLabel,
  getDDayLabel,
  isSameDay,
  toDateInputValue,
} from "@/lib/date-utils";
import TravelMap from "@/components/TravelMap";
import { AllEventsPanel } from "./dashboard/AllEventsPanel";
import { CalendarMonth } from "./dashboard/CalendarMonth";
import { CoupleInfoPanel } from "./dashboard/CoupleInfoPanel";
import { DashboardHero } from "./dashboard/DashboardHero";
import { DashboardTabs, type DashboardTab } from "./dashboard/DashboardTabs";
import { DayViewPanel } from "./dashboard/DayViewPanel";
import { QuickAddCard } from "./dashboard/QuickAddCard";
import { FeedbackBanner, OfflineBanner } from "./dashboard/StatusBanners";
import { FIXED_ROOM_CODE } from "./dashboard/dashboardShared";
import { useCoupleRoom } from "./dashboard/useCoupleRoom";
import { useEventEditor } from "./dashboard/useEventEditor";

export function CoupleDashboard() {
  const [activeTab, setActiveTab] = useState<DashboardTab>("calendar");
  const activeRoomCode = FIXED_ROOM_CODE;
  const { state, syncStatus, retryKey, retry } = useCoupleRoom(activeRoomCode);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(toDateInputValue(new Date()));

  const sortedEvents = useMemo(
    () => [...state.events].sort(compareCalendarEvents),
    [state.events],
  );

  const selectedDateEvents = useMemo(
    () => sortedEvents.filter((event) => isSameDay(event.date, selectedDate)),
    [selectedDate, sortedEvents],
  );

  const editor = useEventEditor({
    roomCode: activeRoomCode,
    selectedDate,
    setSelectedDate,
    sortedEvents,
  });

  const dDayLabel = useMemo(() => getDDayLabel(state.anniversaryDate), [state.anniversaryDate]);

  const coupleTitle = `${state.partnerOneName || "한 사람"} & ${state.partnerTwoName || "다른 사람"}`;

  const handleSelectDate = (date: string) => {
    /*
     * 모바일에서는 날짜 칸이 점 요약만 보여주므로, 탭했을 때 곧바로 입력 폼을
     * 여는 대신 날짜만 선택해 아래 Day View에 그 날 일정을 펼친다.
     * (추가는 헤더의 "Quick Add 열기" 버튼으로)
     * 렌더가 아니라 핸들러 안에서만 화면 폭을 읽으므로 하이드레이션과 무관하다.
     */
    const isMobile =
      typeof window !== "undefined" && window.matchMedia("(max-width: 768px)").matches;

    if (isMobile) {
      editor.selectDateOnly(date);
      return;
    }

    editor.openCreateFormForDate(date);
    editor.setEventFeedback({
      tone: "info",
      text: `${formatSelectedDateLabel(date)} 일정 입력 창을 열었어요.`,
    });
  };

  const quickAddContent = (
    <QuickAddCard
      allDay={editor.newEventAllDay}
      color={editor.newEventColor}
      date={editor.newEventDate}
      endTime={editor.newEventEndTime}
      endTimeOptions={editor.endTimeOptions}
      isEditing={editor.isEditingEvent}
      isSubmitting={editor.isCreatingEvent}
      note={editor.newEventNote}
      onAllDayChange={(checked) => {
        editor.setNewEventAllDay(checked);
        if (checked) {
          editor.setNewEventStartTime("");
          editor.setNewEventEndTime("");
        }
      }}
      onClose={editor.closeQuickAdd}
      onColorChange={editor.setNewEventColor}
      onDateChange={(value) => {
        editor.setNewEventDate(value);
        setSelectedDate(value);
      }}
      onEndTimeChange={editor.setNewEventEndTime}
      onNoteChange={editor.setNewEventNote}
      onStartTimeChange={editor.setNewEventStartTime}
      onSubmit={editor.handleEventCreate}
      onTitleChange={editor.setNewEventTitle}
      roomCode={activeRoomCode}
      startTime={editor.newEventStartTime}
      title={editor.newEventTitle}
    />
  );

  return (
    <main className="page-shell">
      <DashboardHero
        dDayLabel={dDayLabel}
        eventCount={sortedEvents.length}
        syncStatus={syncStatus}
      />

      {syncStatus === "offline" && (
        <OfflineBanner
          hasData={state.events.length > 0 || Boolean(state.partnerOneName)}
          onRetry={retry}
        />
      )}

      <DashboardTabs activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === "map" && (
        <TravelMap
          roomCode={activeRoomCode}
          retryKey={retryKey}
          partnerNames={{
            one: state.partnerOneName || "한 사람",
            two: state.partnerTwoName || "다른 사람",
          }}
        />
      )}

      {activeTab === "calendar" && (
      <section className="dashboard-grid">
        <div className="side-column">
          {/* panel-* 클래스는 모바일에서 CSS order로 순서를 바꾸기 위한 훅 */}
          <CoupleInfoPanel roomCode={activeRoomCode} state={state} />

          <DayViewPanel
            events={selectedDateEvents}
            onEdit={editor.startEditingEvent}
            selectedDate={selectedDate}
          />
        </div>

        <div className="main-column">
          <CalendarMonth
            currentMonth={currentMonth}
            events={sortedEvents}
            onNext={() =>
              setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1))
            }
            onPrevious={() =>
              setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1))
            }
            onSelectDate={handleSelectDate}
            onToggleQuickAdd={() => {
              if (editor.isQuickAddOpen) {
                editor.closeQuickAdd();
                return;
              }

              editor.openCreateFormForDate(selectedDate);
            }}
            quickAddContent={quickAddContent}
            quickAddOpen={editor.isQuickAddOpen}
            selectedDate={selectedDate}
          />

          <FeedbackBanner message={editor.eventFeedback} />

          <AllEventsPanel
            confirmingDeleteId={editor.confirmingDeleteId}
            coupleTitle={coupleTitle}
            deletingEventId={editor.deletingEventId}
            events={sortedEvents}
            onCancelDelete={() => editor.setConfirmingDeleteId(null)}
            onDelete={editor.handleEventDelete}
            onEdit={editor.startEditingEvent}
            onRequestDelete={editor.setConfirmingDeleteId}
          />
        </div>
      </section>
      )}
    </main>
  );
}
