
export type UserRole = 'encargado' | 'profesor' | 'auxiliar'

export type ItemCategory = 'reactivo' | 'equipo' | 'vidrio' | 'consumible'

export type PhysicalState = 'solido' | 'liquido' | 'gas'

export type EquipmentStatus = 'disponible' | 'en_uso' | 'en_reparacion' | 'dado_de_baja'

export type GlasswareCondition = 'bueno' | 'danado' | 'dado_de_baja'

export type MovementType = 'entrada' | 'salida' | 'ajuste' | 'baja'

export type RequestStatus = 'pendiente' | 'aprobado' | 'rechazado' | 'entregado'

export type NotificationType = 'stock_minimo' | 'proximo_vencimiento' | 'vencido'

export type GHSHazard =
  | 'explosivo'
  | 'inflamable'
  | 'oxidante'
  | 'gas_presion'
  | 'corrosivo'
  | 'toxico'
  | 'nocivo'
  | 'peligro_ambiental'
  | 'peligro_grave'

export interface User {
  id: string
  full_name: string
  email: string
  role: UserRole
  created_at: string
}

export interface Location {
  id: string
  name: string
  notes?: string
}

export interface Supplier {
  id: string
  name: string
  contact?: string
  email?: string
  phone?: string
}

export interface Item {
  id: string
  code: string
  name: string
  category: ItemCategory
  location_id: string
  location?: Location
  unit: string
  stock_current: number
  stock_minimum: number
  description?: string
  created_at: string
  updated_at: string
  chemical_details?: ChemicalDetails
  equipment_details?: EquipmentDetails
  glassware_details?: GlasswareDetails
}

export interface ChemicalDetails {
  item_id: string
  formula?: string
  cas_number?: string
  concentration?: string
  purity?: number
  physical_state?: PhysicalState
  expiration_date?: string
  ghs_hazards: GHSHazard[]
  sds_url?: string
  is_controlled: boolean
  control_notes?: string
  lot_number?: string
  supplier_id?: string
  supplier?: Supplier
}

export interface EquipmentDetails {
  item_id: string
  brand?: string
  model?: string
  serial_number?: string
  purchase_date?: string
  last_maintenance?: string
  next_maintenance?: string
  status: EquipmentStatus
}

export interface GlasswareDetails {
  item_id: string
  capacity_ml?: number
  material?: string
  condition: GlasswareCondition
}

export interface KardexEntry {
  id: string
  item_id: string
  item?: Item
  movement_type: MovementType
  quantity: number
  stock_before: number
  stock_after: number
  reason: string
  user_id: string
  user?: User
  notes?: string
  created_at: string
}

export interface Request {
  id: string
  teacher_id: string
  teacher?: User
  status: RequestStatus
  notes?: string
  practice_name?: string
  class_group?: string
  created_at: string
  updated_at: string
  items?: RequestItem[]
}

export interface RequestItem {
  id: string
  request_id: string
  item_id: string
  item?: Item
  quantity_requested: number
  quantity_delivered?: number
}

export interface Notification {
  id: string
  user_id: string
  type: NotificationType
  item_id: string
  item?: Item
  message: string
  is_read: boolean
  created_at: string
}

export interface DashboardStats {
  total_items: number
  low_stock_count: number
  expiring_soon_count: number
  pending_requests_count: number
}
