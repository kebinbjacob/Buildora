import { updatePurchaseOrder, deletePurchaseOrder, PurchaseOrder } from '../resourceService';
import { supabase } from '@/lib/supabase/client';

jest.mock('@/lib/supabase/client', () => ({
  supabase: {
    from: jest.fn()
  }
}));

describe('Procurement Service (resourceService)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('updatePurchaseOrder', () => {
    it('throws error if modifying a Paid PO to something other than Cancelled', async () => {
      const mockSingle = jest.fn().mockResolvedValue({ data: { status: 'Paid' }, error: null });
      const mockEq = jest.fn().mockReturnValue({ single: mockSingle });
      const mockSelect = jest.fn().mockReturnValue({ eq: mockEq });

      (supabase.from as jest.Mock).mockReturnValue({ select: mockSelect });

      await expect(updatePurchaseOrder('123', { status: 'Delivered', total_amount: 500 }))
        .rejects
        .toThrow('Paid purchase orders cannot be modified.');
    });

    it('allows updating a Paid PO to Cancelled (Void)', async () => {
      const mockSingle = jest.fn().mockResolvedValue({ data: { status: 'Paid' }, error: null });
      const mockEq = jest.fn().mockReturnValue({ single: mockSingle });
      const mockSelect = jest.fn().mockReturnValue({ eq: mockEq });

      const mockUpdateSingle = jest.fn().mockResolvedValue({ error: null });
      const mockUpdateEq = jest.fn().mockReturnValue({ single: mockUpdateSingle });
      const mockUpdate = jest.fn().mockReturnValue({ eq: mockUpdateEq });

      (supabase.from as jest.Mock).mockImplementation((table) => {
        if (table === 'purchase_orders') {
          return { select: mockSelect, update: mockUpdate };
        }
        return {};
      });

      // Should not throw
      await expect(updatePurchaseOrder('123', { status: 'Cancelled' })).resolves.toBeUndefined();
    });
  });

  describe('deletePurchaseOrder', () => {
    it('throws error if deleting a Paid PO', async () => {
      const mockSingle = jest.fn().mockResolvedValue({ data: { status: 'Paid' }, error: null });
      const mockEq = jest.fn().mockReturnValue({ single: mockSingle });
      const mockSelect = jest.fn().mockReturnValue({ eq: mockEq });

      (supabase.from as jest.Mock).mockReturnValue({ select: mockSelect });

      await expect(deletePurchaseOrder('123'))
        .rejects
        .toThrow('Paid purchase orders cannot be deleted. Please cancel/void them instead.');
    });
  });
});