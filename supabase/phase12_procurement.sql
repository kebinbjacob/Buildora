-- ==========================================
-- Phase 12: Procurement Improvements
-- ==========================================

-- 1. Add fields for tax, freight, and discount
ALTER TABLE public.purchase_orders 
ADD COLUMN IF NOT EXISTS tax_amount numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS freight_amount numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS discount_amount numeric DEFAULT 0;

-- 2. Migrate existing statuses if needed
UPDATE public.purchase_orders SET status = 'Ordered' WHERE status = 'Sent';
UPDATE public.purchase_orders SET status = 'Received' WHERE status = 'Delivered';

-- Note: Ensure we don't break existing data; total_amount was already there.
