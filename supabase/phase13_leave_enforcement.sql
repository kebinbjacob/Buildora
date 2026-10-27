-- ==========================================
-- Phase 13.5: Enforce Workflows on Leave
-- ==========================================

-- Add the tracking column to leave_requests
ALTER TABLE public.leave_requests
ADD COLUMN IF NOT EXISTS current_approval_step integer DEFAULT 1;

-- Ensure pending requests start at step 1
UPDATE public.leave_requests
SET current_approval_step = 1
WHERE status = 'Pending' AND current_approval_step IS NULL;
