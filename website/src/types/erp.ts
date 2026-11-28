export interface Company {
  id: string;
  _id?: string;
  name: string;
  company_code: string;
  email?: string;
  phone?: string;
  address?: string;
  industry?: string;
  subscription_status?: string;
  subscription_plan?: string;
  trial_ends_at?: number;
  subscription_expires_at?: number;
  created_at?: number;
}

export interface AuthUser {
  id: string;
  name: string;
  role: string;
  email?: string;
  employeeCode?: string;
  companyId: string;
  companyCode?: string;
  companyName?: string;
  isAdmin: boolean;
  permissions: string[];
}

export interface CompanyRole {
  id: string;
  _id?: string;
  company_id?: string;
  name: string;
  description?: string;
  permissions: string[];
  is_system?: boolean;
  created_at?: number;
}

export interface StaffMember {
  id: string;
  _id?: string;
  company_id?: string;
  employee_code: string;
  name: string;
  role: string;
  shift?: string;
  department?: string;
  phone?: string;
  pin?: string;
  status?: string;
  daily_rate?: number;
  created_at?: number;
}

export interface StaffAttendance {
  id: string;
  _id?: string;
  staff_id: string;
  staff_name?: string;
  date: string;
  status: 'PRESENT' | 'HALF_DAY' | 'ABSENT' | 'LEAVE';
  shift?: string;
  notes?: string;
  created_at?: number;
}

export interface Machine {
  id: string;
  _id?: string;
  code: string;
  name: string;
  type?: string;
  line_id?: string;
  line_name?: string;
  status: 'RUNNING' | 'IDLE' | 'BREAKDOWN' | 'MAINTENANCE' | 'OFFLINE';
  current_product_id?: string;
  current_operator?: string;
  runtime_seconds?: number;
  shift_morning_operator?: string;
  shift_evening_operator?: string;
  shift_night_operator?: string;
  notes?: string;
  updated_at?: number;
}

export interface ProductionOrder {
  id: string;
  _id?: string;
  order_number: string;
  product_id: string;
  product_name?: string;
  plan_id?: string;
  production_plan_id?: string;
  target_quantity: number;
  produced_quantity: number;
  rejected_quantity?: number;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'DELAYED' | 'CANCELLED';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  qc_status?: 'PENDING' | 'PASSED' | 'FAILED' | 'WAIVED';
  qc_inspector?: string;
  qc_notes?: string;
  assigned_machines?: string[];
  assigned_workers?: string[];
  due_date?: number;
  notes?: string;
  created_at?: number;
  updated_at?: number;
}

export interface ProductionPlan {
  id: string;
  _id?: string;
  plan_number: string;
  product_id: string;
  product_name?: string;
  target_quantity: number;
  status: 'DRAFT' | 'APPROVED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  start_date?: number;
  end_date?: number;
  notes?: string;
  created_at?: number;
}

export interface ProductionEntry {
  id: string;
  _id?: string;
  production_order_id: string;
  machine_id?: string;
  machine_name?: string;
  shift?: string;
  operator?: string;
  good_quantity: number;
  rejected_quantity?: number;
  scrap_quantity?: number;
  entry_timestamp?: number;
  created_at?: number;
}

export interface Material {
  id: string;
  _id?: string;
  code: string;
  name: string;
  category?: string;
  unit: string;
  current_stock: number;
  min_stock?: number;
  max_stock?: number;
  unit_cost?: number;
  supplier_name?: string;
  location?: string;
  updated_at?: number;
}

export interface Product {
  id: string;
  _id?: string;
  code: string;
  name: string;
  unit: string;
  category?: string;
  description?: string;
  selling_price?: number;
  created_at?: number;
}

export interface Bom {
  id: string;
  _id?: string;
  product_id: string;
  version?: string;
  is_active?: boolean;
  output_quantity?: number;
  created_at?: number;
}

export interface BomItem {
  id: string;
  _id?: string;
  bom_id: string;
  product_id?: string;
  material_id: string;
  material_name?: string;
  quantity_per_unit: number;
  unit?: string;
}

export interface FinishedGood {
  id: string;
  _id?: string;
  product_id: string;
  product_name?: string;
  product_code?: string;
  available_quantity: number;
  produced_quantity?: number;
  quality_passed_quantity?: number;
  dispatched_quantity?: number;
  rejected_quantity?: number;
  unit?: string;
  batch_number?: string;
  location?: string;
  updated_at?: number;
}

export interface PurchaseOrder {
  id: string;
  _id?: string;
  po_number: string;
  supplier_id?: string;
  supplier_name: string;
  status: 'DRAFT' | 'ISSUED' | 'PLACED' | 'PARTIALLY_RECEIVED' | 'RECEIVED' | 'CANCELLED';
  total_amount?: number;
  expected_date?: number;
  items?: Array<{
    material_id: string;
    material_name?: string;
    quantity: number;
    received_quantity?: number;
    unit_price?: number;
  }>;
  notes?: string;
  created_at?: number;
}

export interface PurchaseRequest {
  id: string;
  _id?: string;
  pr_number: string;
  material_id?: string;
  material_name: string;
  quantity: number;
  unit?: string;
  priority?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CONVERTED';
  requested_by?: string;
  notes?: string;
  created_at?: number;
}

export interface GrnReceipt {
  id: string;
  _id?: string;
  grn_number: string;
  po_id?: string;
  po_number?: string;
  supplier_name?: string;
  received_date?: number;
  notes?: string;
  items?: Array<{
    material_id: string;
    material_name?: string;
    quantity: number;
  }>;
  created_at?: number;
}

export interface Supplier {
  id: string;
  _id?: string;
  name: string;
  contact_person?: string;
  phone?: string;
  email?: string;
  address?: string;
  gst_number?: string;
  created_at?: number;
}

export interface Customer {
  id: string;
  _id?: string;
  name: string;
  contact_person?: string;
  phone?: string;
  email?: string;
  address?: string;
  gst_number?: string;
  created_at?: number;
}

export interface DispatchOrder {
  id: string;
  _id?: string;
  dispatch_number: string;
  customer_id?: string;
  customer_name: string;
  product_id: string;
  product_name?: string;
  quantity: number;
  unit?: string;
  status: 'READY' | 'DISPATCHED' | 'DELIVERED' | 'CANCELLED';
  vehicle_number?: string;
  driver_name?: string;
  notes?: string;
  dispatched_at?: number;
  delivered_at?: number;
  created_at?: number;
}

export interface QualityInspection {
  id: string;
  _id?: string;
  batch_number: string;
  production_order_id?: string;
  product_name?: string;
  inspector: string;
  overall_result: 'PASS' | 'FAIL' | 'PARTIAL_PASS';
  rejection_action?: string;
  notes?: string;
  inspected_at?: number;
  created_at?: number;
}

export interface ReworkOrder {
  id: string;
  _id?: string;
  rework_number: string;
  production_order_id?: string;
  batch_number?: string;
  quantity: number;
  reason: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'COMPLETED';
  notes?: string;
  created_at?: number;
  completed_at?: number;
}

export interface MaintenanceOrder {
  id: string;
  _id?: string;
  order_number: string;
  machine_id: string;
  machine_name?: string;
  type: 'PREVENTIVE' | 'CORRECTIVE' | 'BREAKDOWN';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status: 'OPEN' | 'IN_PROGRESS' | 'COMPLETED';
  issue: string;
  assigned_team?: string;
  root_cause?: string;
  action_taken?: string;
  parts_used?: string;
  created_at?: number;
  completed_at?: number;
}

export interface ActivityItem {
  id: string;
  _id?: string;
  event_type: string;
  title: string;
  description?: string;
  reference_type?: string;
  reference_id?: string;
  created_at?: number;
}

export interface NotificationItem {
  id: string;
  _id?: string;
  title: string;
  message: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  is_read?: boolean;
  reference_type?: string;
  reference_id?: string;
  created_at?: number;
}

export interface DashboardStats {
  kpis?: {
    totalOrders?: number;
    activeOrders?: number;
    completedOrders?: number;
    totalProduced?: number;
    totalRejected?: number;
    lowStockCount?: number;
    openMaintenance?: number;
    pendingQc?: number;
    readyDispatch?: number;
    presentStaff?: number;
    totalStaff?: number;
    efficiency?: number;
  };
  machines?: {
    total?: number;
    running?: number;
    idle?: number;
    breakdown?: number;
    maintenance?: number;
  };
  monthlyTrend?: Array<{
    month: string;
    produced: number;
    target?: number;
  }>;
  recentActivity?: ActivityItem[];
  alerts?: NotificationItem[];
}

