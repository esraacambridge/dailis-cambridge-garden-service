export type Service = {
  id: string;
  slug: string;
  name: string;
  short_description: string;
  description: string;
  seo_title: string;
  seo_description: string;
  benefits: string[];
  image_url: string | null;
  is_active: boolean;
  display_order: number;
  show_in_header: boolean;
  header_order: number;
  header_icon: string | null;
};

export type ServiceImage = {
  id: string;
  service_id: string;
  storage_path: string;
  alt_text: string;
  sort_order: number;
};

export type WebsiteSettings = {
  id: boolean;
  business_name: string;
  owner_name: string;
  phone: string;
  email: string;
  location: string;
  logo_path: string;
};

export type Booking = {
  id: string;
  reference: string;
  full_name: string;
  email: string;
  phone: string;
  service_id: string;
  preferred_date: string | null;
  preferred_time: string | null;
  property_address: string | null;
  postcode: string | null;
  job_description: string | null;
  marketing_source: string;
  marketing_source_other: string | null;
  status: 'New' | 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled';
  internal_notes: string | null;
  created_at: string;
  services?: { name: string; slug: string } | null;
};

export type BookingPhoto = {
  id: string;
  booking_id: string;
  storage_path: string;
};

export type ProjectImage = {
  id: string;
  project_id: string;
  image_type: 'before' | 'after' | 'gallery';
  storage_path: string;
  sort_order: number;
  pair_key: string | null;
};

export type Project = {
  id: string;
  title: string;
  service_id: string;
  description: string;
  location: string;
  project_date: string | null;
  display_type: 'Before & After' | 'Gallery Only';
  cover_image_path: string | null;
  is_published: boolean;
  show_on_home: boolean;
  created_at: string;
  services?: { name: string; slug: string } | null;
  project_images?: ProjectImage[];
};

export type ServiceArea = {
  id: string;
  name: string;
  display_order: number;
  is_published: boolean;
};

export type ContactMessage = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  message: string;
  is_read: boolean;
  created_at: string;
};
