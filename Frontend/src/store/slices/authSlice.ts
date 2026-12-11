import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
// Session transport metadata only. User data belongs to the getCurrentUser cache.
const initialState = {
  csrfToken: null as string | null,
  sessionExpired: false,
  adminCsrfToken: null as string | null,
  adminSessionExpired: false,
};
const slice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCsrfToken(state, action: PayloadAction<string>) {
      state.csrfToken = action.payload;
      state.sessionExpired = false;
    },
    sessionExpired(state) {
      state.csrfToken = null;
      state.sessionExpired = true;
    },
    clearSession() {
      return initialState;
    },
    setAdminCsrfToken(state, action: PayloadAction<string>) {
      state.adminCsrfToken = action.payload;
      state.adminSessionExpired = false;
    },
    adminSessionExpired(state) {
      state.adminCsrfToken = null;
      state.adminSessionExpired = true;
    },
  },
});
export const {
  setCsrfToken,
  sessionExpired,
  clearSession,
  setAdminCsrfToken,
  adminSessionExpired,
} = slice.actions;
export default slice.reducer;
