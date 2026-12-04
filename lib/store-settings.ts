export type StoreSettings = {
  id: boolean;
  store_name: string;
  contact_email: string;
  contact_phone: string;
  contact_address: string;
  store_logo_url: string | null;
  currency: "INR";
  announcement_bar_enabled: boolean;
};

export const defaultStoreSettings: StoreSettings = {
  id: true,
  store_name: "RICH LOOK",
  contact_email: "",
  contact_phone: "",
  contact_address: "",
  store_logo_url: null,
  currency: "INR",
  announcement_bar_enabled: true
};
