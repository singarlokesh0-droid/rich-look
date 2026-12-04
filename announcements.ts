export const announcementTypeOptions = [
  { value: "new_collection_arrived", label: "New collection arrived", suggestion: "A new collection has arrived. Discover the latest edit." },
  { value: "new_shirts_available", label: "New shirts available", suggestion: "New shirts just landed. Find your new everyday favorite." },
  { value: "new_tshirt_collection", label: "New T-shirt collection", suggestion: "Fresh T-shirts, new fits. Explore the collection." },
  { value: "new_jeans_collection", label: "New jeans collection", suggestion: "New-season denim is here. Find your perfect fit." },
  { value: "flat_20_off", label: "Flat 20% OFF", suggestion: "Enjoy 20% off selected styles for a limited time." },
  { value: "festival_offers", label: "Special festival offers", suggestion: "Celebrate the season with exclusive offers." },
  { value: "limited_time_sale", label: "Limited-time sale", suggestion: "Limited-time offers. Shop before they are gone." },
  { value: "store_update", label: "Store update", suggestion: "Discover what is new at RICH LOOK." }
] as const;

export type AnnouncementType = typeof announcementTypeOptions[number]["value"];

export type AnnouncementRecord = {
  id: string;
  message: string;
  announcement_type: AnnouncementType;
  priority: number;
  active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
};
