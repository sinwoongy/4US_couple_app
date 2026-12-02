"use client";

import { useEffect, useMemo, useState } from "react";
import { createEvent, deleteEvent, updateEvent } from "@/lib/couple-store";
import { formatSelectedDateLabel, toDateInputValue } from "@/lib/date-utils";
import type { CalendarEvent } from "@/lib/types";
import {
  DEFAULT_EVENT_COLOR,
  TIME_OPTIONS,
  getErrorMessage,
  type FeedbackMessage,
} from "./dashboardShared";

/** Quick Add / 일정 수정 폼 상태와 일정 생성·수정·삭제 핸들러 */
export function useEventEditor({
  roomCode,
  selectedDate,
  setSelectedDate,
  sortedEvents,
}: {
  roomCode: string;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  sortedEvents: CalendarEvent[];
}) {
  const [newEventTitle, setNewEventTitle] = useState("");
  const [newEventDate, setNewEventDate] = useState(toDateInputValue(new Date()));
  const [newEventNote, setNewEventNote] = useState("");
  const [newEventColor, setNewEventColor] = useState(DEFAULT_EVENT_COLOR);
  const [newEventAllDay, setNewEventAllDay] = useState(false);
  const [newEventStartTime, setNewEventStartTime] = useState("");
  const [newEventEndTime, setNewEventEndTime] = useState("");
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventFeedback, setEventFeedback] = useState<FeedbackMessage | null>(null);
  const [isCreatingEvent, setIsCreatingEvent] = useState(false);
  const [deletingEventId, setDeletingEventId] = useState<string | null>(null);
  // 삭제 확인 대기 중인 일정. 실수로 한 번 눌러 지워지지 않도록 2단계로 받는다.
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);

  useEffect(() => {
    setNewEventDate(selectedDate);
  }, [selectedDate]);

  useEffect(() => {
    if (!newEventStartTime) {
      setNewEventEndTime("");
      return;
    }

    if (newEventEndTime && newEventEndTime <= newEventStartTime) {
      setNewEventEndTime("");
    }
  }, [newEventEndTime, newEventStartTime]);

  const endTimeOptions = useMemo(
    () =>
      newEventStartTime
        ? TIME_OPTIONS.filter((option) => option > newEventStartTime)
        : [],
    [newEventStartTime],
  );

  const editingEvent = useMemo(
    () => sortedEvents.find((event) => event.id === editingEventId) ?? null,
    [editingEventId, sortedEvents],
  );
  const isEditingEvent = Boolean(editingEventId);

  const resetQuickAddForm = () => {
    setNewEventTitle("");
    setNewEventNote("");
    setNewEventColor(DEFAULT_EVENT_COLOR);
    setNewEventAllDay(false);
    setNewEventStartTime("");
    setNewEventEndTime("");
  };

  const openCreateFormForDate = (date: string) => {
    setEditingEventId(null);
    setSelectedDate(date);
    setNewEventDate(date);
    resetQuickAddForm();
    setIsQuickAddOpen(true);
  };

  /** 모바일 전용: 입력 폼은 열지 않고 날짜만 선택해 Day View를 보여준다 */
  const selectDateOnly = (date: string) => {
    setEditingEventId(null);
    setSelectedDate(date);
    setNewEventDate(date);
    setIsQuickAddOpen(false);
    setEventFeedback(null);
  };

  const startEditingEvent = (event: CalendarEvent) => {
    setEditingEventId(event.id);
    setSelectedDate(event.date);
    setNewEventDate(event.date);
    setNewEventTitle(event.title);
    setNewEventNote(event.note);
    setNewEventColor(event.color || DEFAULT_EVENT_COLOR);
    setNewEventAllDay(event.allDay);
    setNewEventStartTime(event.allDay ? "" : event.startTime);
    setNewEventEndTime(event.allDay ? "" : event.endTime);
    setIsQuickAddOpen(true);
    setEventFeedback({
      tone: "info",
      text: `${formatSelectedDateLabel(event.date)} 일정 수정 창을 열었어요.`,
    });
  };

  const closeQuickAdd = () => {
    setIsQuickAddOpen(false);
    setEditingEventId(null);
    resetQuickAddForm();
    setNewEventDate(selectedDate);
  };

  const handleEventCreate = async () => {
    const trimmedTitle = newEventTitle.trim();
    const trimmedNote = newEventNote.trim();

    if (!trimmedTitle) {
      setEventFeedback({
        tone: "error",
        text: "일정 제목을 입력해 주세요.",
      });
      return;
    }

    if (!newEventDate) {
      setEventFeedback({
        tone: "error",
        text: "일정 날짜를 선택해 주세요.",
      });
      return;
    }

    if (!newEventAllDay && !newEventStartTime) {
      setEventFeedback({
        tone: "error",
        text: "시작 시간을 먼저 선택해 주세요.",
      });
      return;
    }

    if (!newEventAllDay && !newEventEndTime) {
      setEventFeedback({
        tone: "error",
        text: "종료 시간을 선택해 주세요.",
      });
      return;
    }

    setIsCreatingEvent(true);
    setEventFeedback(null);

    try {
      const payload = {
        title: trimmedTitle,
        date: newEventDate,
        note: trimmedNote,
        color: newEventColor,
        allDay: newEventAllDay,
        startTime: newEventAllDay ? "" : newEventStartTime,
        endTime: newEventAllDay ? "" : newEventEndTime,
      };

      if (editingEventId) {
        await updateEvent(roomCode, editingEventId, payload);
      } else {
        await createEvent(roomCode, payload);
      }

      resetQuickAddForm();
      setSelectedDate(newEventDate);
      setIsQuickAddOpen(false);
      setEditingEventId(null);
      setEventFeedback({
        tone: "success",
        text: editingEventId
          ? `${formatSelectedDateLabel(newEventDate)} 일정을 수정했어요.`
          : `${formatSelectedDateLabel(newEventDate)} 일정이 추가됐어요.`,
      });
    } catch (error) {
      setEventFeedback({
        tone: "error",
        text: getErrorMessage(
          error,
          editingEventId ? "일정을 수정하지 못했어요." : "일정을 저장하지 못했어요.",
        ),
      });
    } finally {
      setIsCreatingEvent(false);
    }
  };

  const handleEventDelete = async (eventId: string) => {
    if (!roomCode) {
      setEventFeedback({
        tone: "error",
        text: "먼저 커플 코드를 연결해 주세요.",
      });
      return;
    }

    setConfirmingDeleteId(null);
    setDeletingEventId(eventId);
    setEventFeedback(null);

    try {
      await deleteEvent(roomCode, eventId);
      setEventFeedback({
        tone: "success",
        text: "일정을 삭제했어요.",
      });
    } catch (error) {
      setEventFeedback({
        tone: "error",
        text: getErrorMessage(error, "일정을 삭제하지 못했어요."),
      });
    } finally {
      setDeletingEventId(null);
    }
  };

  return {
    // 폼 값
    newEventTitle,
    setNewEventTitle,
    newEventDate,
    setNewEventDate,
    newEventNote,
    setNewEventNote,
    newEventColor,
    setNewEventColor,
    newEventAllDay,
    setNewEventAllDay,
    newEventStartTime,
    setNewEventStartTime,
    newEventEndTime,
    setNewEventEndTime,
    endTimeOptions,
    // 열림/편집 상태
    isQuickAddOpen,
    editingEvent,
    isEditingEvent,
    isCreatingEvent,
    eventFeedback,
    setEventFeedback,
    // 삭제 상태
    deletingEventId,
    confirmingDeleteId,
    setConfirmingDeleteId,
    // 핸들러
    openCreateFormForDate,
    selectDateOnly,
    startEditingEvent,
    closeQuickAdd,
    handleEventCreate,
    handleEventDelete,
  };
}
