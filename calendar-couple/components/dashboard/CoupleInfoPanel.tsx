"use client";

import { FormEvent, useState } from "react";
import { updateCoupleDetails } from "@/lib/couple-store";
import type { CoupleState } from "@/lib/types";
import { getErrorMessage, type FeedbackMessage } from "./dashboardShared";
import { FeedbackBanner } from "./StatusBanners";

export function CoupleInfoPanel({
  roomCode,
  state,
}: {
  roomCode: string;
  state: CoupleState;
}) {
  const [detailsFeedback, setDetailsFeedback] = useState<FeedbackMessage | null>(null);
  const [isSavingDetails, setIsSavingDetails] = useState(false);

  const handleCoupleDetailsSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    const partnerOneName = String(formData.get("partnerOneName") ?? "").trim();
    const partnerTwoName = String(formData.get("partnerTwoName") ?? "").trim();
    const anniversaryDate = String(formData.get("anniversaryDate") ?? "");

    if (!partnerOneName && !partnerTwoName && !anniversaryDate) {
      setDetailsFeedback({
        tone: "error",
        text: "이름이나 기념일 중 하나 이상 입력해 주세요.",
      });
      return;
    }

    setIsSavingDetails(true);
    setDetailsFeedback(null);

    try {
      await updateCoupleDetails(roomCode, {
        partnerOneName,
        partnerTwoName,
        anniversaryDate,
      });
      setDetailsFeedback({
        tone: "success",
        text: "커플 기본 정보를 저장했어요.",
      });
    } catch (error) {
      setDetailsFeedback({
        tone: "error",
        text: getErrorMessage(error, "기본 정보를 저장하지 못했어요."),
      });
    } finally {
      setIsSavingDetails(false);
    }
  };

  return (
    <section className="panel panel-couple">
      <p className="eyebrow">D-Day</p>
      <h2>커플 기본 정보</h2>
      <form className="field-grid" onSubmit={handleCoupleDetailsSave}>
        <div className="field-grid two-col">
          <div className="field">
            <label htmlFor="partnerOneName">이름 1</label>
            <input
              defaultValue={state.partnerOneName}
              id="partnerOneName"
              name="partnerOneName"
              placeholder="예: 유나"
            />
          </div>
          <div className="field">
            <label htmlFor="partnerTwoName">이름 2</label>
            <input
              defaultValue={state.partnerTwoName}
              id="partnerTwoName"
              name="partnerTwoName"
              placeholder="예: 민호"
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="anniversaryDate">기념일</label>
          <input
            defaultValue={state.anniversaryDate}
            id="anniversaryDate"
            name="anniversaryDate"
            type="date"
          />
        </div>

        <div className="actions-row">
          <button
            className="primary-button"
            disabled={isSavingDetails}
            type="submit"
          >
            {isSavingDetails ? "저장 중..." : "저장하기"}
          </button>
        </div>
      </form>

      <FeedbackBanner message={detailsFeedback} />
    </section>
  );
}
