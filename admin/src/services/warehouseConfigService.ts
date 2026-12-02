import { httpClient } from './client';
import { AdminUserWarehouseInventoryDTO, SpecialItemConfig } from '@shared';

export const warehouseConfigService = {
    /**
     * Fetches all special item to reward fragment mappings.
     * @returns List of SpecialItemConfig entries
     */
    async getSpecialItemConfigs(): Promise<{ configs: SpecialItemConfig[] }> {
        return httpClient.get<{ configs: SpecialItemConfig[] }>('/admin/special-items-config');
    },

    /**
     * Creates a new reward-to-fragment mapping configuration.
     * @param data - Target rewardId and fragmentType
     * @returns Newly created SpecialItemConfig
     */
    async createSpecialItemConfig(data: { rewardId: string; fragmentType: string }): Promise<{ config: SpecialItemConfig }> {
        return httpClient.post<{ config: SpecialItemConfig }>('/admin/special-items-config', data);
    },

    /**
     * Updates an existing SpecialItemConfig entry.
     * @param id - Config document ID
     * @param data - Fields to toggle
     * @returns Updated SpecialItemConfig
     */
    async updateSpecialItemConfig(id: string, data: { isActive?: boolean; addedToBoxPool?: boolean }): Promise<{ config: SpecialItemConfig }> {
        return httpClient.put<{ config: SpecialItemConfig }>(`/admin/special-items-config/${id}`, data);
    },

    /**
     * Deletes a SpecialItemConfig entry by ID.
     * @param id - Config document ID
     * @returns Confirmation message
     */
    async deleteSpecialItemConfig(id: string): Promise<{ message: string }> {
        return httpClient.delete<{ message: string }>(`/admin/special-items-config/${id}`);
    },

    /**
     * Fetches a user's Special Warehouse inventory (positive quantities)
     * and unused purchased product vouchers (active or pending_use).
     * @param userId - Target user ID
     * @returns Filtered warehouse inventory and unused vouchers
     */
    async getAdminUserWarehouseInventory(userId: string): Promise<AdminUserWarehouseInventoryDTO> {
        return httpClient.get<AdminUserWarehouseInventoryDTO>(`/admin/user-inventory/${userId}`);
    },
};
