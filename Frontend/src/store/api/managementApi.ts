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
      {
        path: string;
        method?: 'POST' | 'PATCH' | 'DELETE';
        body?: unknown;
        expectedVersion?: string;
      }
    >({
      query: ({ path, method = 'POST', body, expectedVersion }) => ({
        url: path,
        method,
        body,
        ...(expectedVersion ? { headers: { 'If-Match': expectedVersion } } : {}),
      }),
      invalidatesTags: [
        'Management',
        'Dashboard',
        'ProductList',
        'Product',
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
    uploadMedia: build.mutation<{ url: string }, File>({
      async queryFn(file, _api, _options, baseQuery) {
        const initialized = await baseQuery({
          url: 'admin/uploads/init',
          method: 'POST',
          body: { name: file.name, mime: file.type, size: file.size },
        });
        if (initialized.error) return { error: initialized.error };
        const { id, chunkSize } = initialized.data as { id: string; chunkSize: number };
        for (let offset = 0, index = 0; offset < file.size; offset += chunkSize, index++) {
          const body = new FormData();
          body.append('file', file.slice(offset, offset + chunkSize), file.name);
          const result = await baseQuery({
            url: `admin/uploads/${id}/chunks/${index}`,
            method: 'POST',
            body,
            timeout: 60000,
          });
          if (result.error) return { error: result.error };
        }
        const result = await baseQuery({
          url: `admin/uploads/${id}/complete`,
          method: 'POST',
          timeout: 120000,
        });
        return result.error ? { error: result.error } : { data: result.data as { url: string } };
      },
    }),
  }),
});
export const {
  useManagementListQuery,
  useManagementReadQuery,
  useManagementWriteMutation,
  useUploadImageMutation,
  useUploadMediaMutation,
} = managementApi;
