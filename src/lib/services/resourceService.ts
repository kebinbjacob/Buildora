import { supabase } from '@/lib/supabase/client';

export interface Material {
  id?: string;
  item_name: string;
  category: string;
  current_stock: number;
  unit: string;
  reorder_level: number;
  location?: string;
  status: string;
  created_at?: string;
}

export interface Equipment {
  id?: string;
  name: string;
  category: string;
  serial_number?: string;
  current_project_id?: string | null;
  status: string;
  last_maintenance_date?: string | null;
  next_maintenance_date?: string | null;
  maintenance_notes?: string | null;
  created_at?: string;
  projects?: { name: string } | null;
}

export interface POLineItem {
  description: string;
  quantity: number;
  unit_price: number;
}

export interface PurchaseOrder {
  id?: string;
  po_number: string;
  vendor_id: string;
  project_id?: string | null;
  order_date: string;
  expected_delivery?: string | null;
  total_amount: number;
  tax_amount?: number;
  freight_amount?: number;
  discount_amount?: number;
  status: string;
  line_items?: POLineItem[] | null;
  created_at?: string;
  vendors?: { name: string } | null;
  projects?: { name: string } | null;
}


export async function getMaterials(): Promise<Material[]> {
  const { data, error } = await supabase.from('materials').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function createMaterial(material: Partial<Material>): Promise<Material> {
  const { data, error } = await supabase.from('materials').insert([material]).select().single();
  if (error) throw error;
  return data;
}

export async function getEquipment(): Promise<Equipment[]> {
  const { data, error } = await supabase
    .from('equipment')
    .select('*, projects(name)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function createEquipment(equipment: Partial<Equipment>): Promise<Equipment> {
  const { data, error } = await supabase.from('equipment').insert([equipment]).select().single();
  if (error) throw error;
  return data;
}

export async function getPurchaseOrders(): Promise<PurchaseOrder[]> {
  const { data, error } = await supabase
    .from('purchase_orders')
    .select('*, vendors(name), projects(name)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function createPurchaseOrder(po: Partial<PurchaseOrder>): Promise<PurchaseOrder> {
  const { data, error } = await supabase.from('purchase_orders').insert([po]).select().single();
  if (error) throw error;
  return data;
}

export async function updateMaterial(id: string, updates: Partial<Material>): Promise<void> {
  const { error } = await supabase.from('materials').update(updates).eq('id', id);
  if (error) throw error;
}

export async function updateEquipment(id: string, updates: Partial<Equipment>): Promise<void> {
  const { error } = await supabase.from('equipment').update(updates).eq('id', id);
  if (error) throw error;
}

export async function updatePurchaseOrder(id: string, updates: Partial<PurchaseOrder>): Promise<void> {
  const { data: existing, error: fetchErr } = await supabase.from('purchase_orders').select('status').eq('id', id).single();
  if (fetchErr) throw fetchErr;
  
  if (existing.status === 'Paid' && updates.status !== 'Cancelled') {
    throw new Error('Paid purchase orders cannot be modified.');
  }

  const { error } = await supabase.from('purchase_orders').update(updates).eq('id', id);
  if (error) throw error;
}

export async function deleteMaterial(id: string): Promise<void> {
  const { error } = await supabase.from('materials').delete().eq('id', id);
  if (error) throw error;
}

export async function deleteEquipment(id: string): Promise<void> {
  const { error } = await supabase.from('equipment').delete().eq('id', id);
  if (error) throw error;
}

export async function deletePurchaseOrder(id: string): Promise<void> {
  const { data: existing, error: fetchErr } = await supabase.from('purchase_orders').select('status').eq('id', id).single();
  if (fetchErr) throw fetchErr;
  if (existing.status === 'Paid') {
    throw new Error('Paid purchase orders cannot be deleted. Please cancel/void them instead.');
  }
  
  const { error } = await supabase.from('purchase_orders').delete().eq('id', id);
  if (error) throw error;
}
