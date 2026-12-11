import { baseApi } from './baseApi';
export type ManagementRecord = { id: string; [key: string]: unknown };
export const managementApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    managementList: build.query<ManagementRecord[], string>({
      query: (section) => `admin/${section}`,
      providesTags: ['Management'],
    }),
    managementRead: build.query<unknown, string>({
      query: (path) => path,
      providesTags: ['Management'],
    }),
    managementWrite: build.mutation<
      ManagementRecord,
      { path: string; method?: 'POST' | 'PATCH' | 'DELETE'; body?: unknown }
    >({
      query: ({ path, method = 'POST', body }) => ({ url: path, method, body }),
      invalidatesTags: [
        'Management',
        'Dashboard',
        'ProductList',
        'Inventory',
        'Category',
        'Coupon',
        'Customer',
        'Review',
        'Analytics',
        'OrderList',
        'Content',
      ],
    }),
    uploadImage: build.mutation<{ url: string }, { name: string; mime: string; base64: string }>({
      query: (body) => ({ url: 'admin/uploads', method: 'POST', body }),
    }),
  }),
});
export const {
  useManagementListQuery,
  useManagementReadQuery,
  useManagementWriteMutation,
  useUploadImageMutation,
} = managementApi;
