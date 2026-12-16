export type CalendarEvent = {
  id: string;
  title: string;
  date: string;
  note: string;
  color: string;
  allDay: boolean;
  startTime: string;
  endTime: string;
  createdAt: string;
};

export type Trip = {
  id: string;
  sido: string;
  sidoCode: string;
  sigungu: string;
  sigunguCode: string;
  dateFrom: string;
  dateTo: string;
  places: string[];
  food: string;
  impression: string;
  rating: number;
  tags: string[];
  createdBy: string;
  createdAt: string;
};

export type ReviewAuthor = "one" | "two";

// 여행 기록(Trip) 하나에 두 사람이 각자 남기는 후기
export type TripReview = {
  id: string;
  tripId: string;
  author: ReviewAuthor;
  rating: number;
  content: string;
  createdAt: string;
  updatedAt: string;
};

export type GeoFeatureProperties = {
  code: string;
  name: string;
  name_eng: string;
  base_year: string;
};

export type CoupleState = {
  partnerOneName: string;
  partnerTwoName: string;
  anniversaryDate: string;
  events: CalendarEvent[];
  updatedAt: string;
};
