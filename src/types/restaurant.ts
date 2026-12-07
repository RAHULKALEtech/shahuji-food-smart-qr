export type PortionType = 'Full Plate' | 'Half Plate' | 'Regular' | 'Large';

export interface PortionPrice {
  portion: PortionType;
  price: number;
}

export interface MenuCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  active: boolean;
}

export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  portions: PortionPrice[];
  dietary: 'veg' | 'non-veg';
  available: boolean;
  prepTimeMinutes: number;
  offerTag?: string;
  discountPercent?: number;
  popular?: boolean;
  recommended?: boolean;
  imageBlobId?: string;
  imageUrl?: string;
  needsPriceVerification?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface DiningTable {
  id: string;
  tableNumber: string;
  label: string;
  capacity: number;
  qrToken: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CartItem {
  cartKey: string;
  menuItemId: string;
  name: string;
  portion: PortionType;
  quantity: number;
  unitPrice: number;
  dietary: 'veg' | 'non-veg';
  discountPercent?: number;
}

export interface OrderItem {
  menuItemId: string;
  name: string;
  portion: PortionType;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  dietary: 'veg' | 'non-veg';
}

export type OrderStatus =
  | 'Pending'
  | 'Accepted'
  | 'Preparing'
  | 'Ready'
  | 'Served'
  | 'Rejected';

export interface Order {
  id: string;
  restaurantId: string;
  tableId: string;
  tableNumber: string;
  qrToken: string;
  items: OrderItem[];
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  finalAmount: number;
  status: OrderStatus;
  notes?: string;
  idempotencyKey: string;
  createdAt: number;
  updatedAt: number;
}

export type AssistanceType =
  | 'Call Waiter'
  | 'Request Water'
  | 'Request Extra Plates'
  | 'Request Spoon / Fork'
  | 'Request Bill'
  | 'General Assistance';

export type AssistanceStatus =
  | 'Pending'
  | 'Accepted'
  | 'In Progress'
  | 'Completed';

export interface AssistanceRequest {
  id: string;
  restaurantId: string;
  tableId: string;
  tableNumber: string;
  requestType: AssistanceType;
  status: AssistanceStatus;
  note?: string;
  createdAt: number;
  updatedAt: number;
}

export interface NotificationLog {
  id: string;
  eventType: 'order' | 'assistance';
  referenceId: string;
  tableNumber: string;
  recipient: '+919960509135';
  message: string;
  channel: 'whatsapp_cloud_api' | 'local_prototype';
  status: 'sent' | 'queued_backend_required' | 'failed';
  errorDetail?: string;
  idempotencyKey: string;
  createdAt: number;
}

export interface RestaurantSettings {
  id: 'primary';
  restaurantId: string;
  name: string;
  tagline: string;
  address: string;
  contactPhone: string;
  fixedWhatsAppNumber: '+919960509135';
  taxPercent: number;
  taxLabel: string;
  currencySymbol: '₹';
  enableWhatsAppNotifications: boolean;
  enableSoundAlerts: boolean;
  showUnavailableItems: boolean;
  logoBlobId?: string;
  updatedAt: number;
}

export interface MediaBlob {
  id: string;
  blob: Blob;
  mimeType: string;
  size: number;
  createdAt: number;
}

export interface CounterRecord {
  key: string;
  value: number;
}
