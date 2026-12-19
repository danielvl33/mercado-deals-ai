export type PublicationChannel = "instagram" | "facebook_page";

export type PublicationStatus =
  | "needs_review"
  | "approved"
  | "pending"
  | "publishing"
  | "published"
  | "failed";

export type PublicationJob = {
  id: string;
  offerId: string;
  offerName: string;
  destinationId: string;
  channel: PublicationChannel;
  status: PublicationStatus;
  content: string;
  createdAt: string;
};
