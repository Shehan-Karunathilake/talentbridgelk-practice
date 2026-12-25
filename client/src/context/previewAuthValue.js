export const previewAuthValue = Object.freeze({
  session: null,
  user: null,
  role: null,
  loading: false,
  profileStatus: "signed-out",
  profileError: "",
  refreshProfile() {},
  async signOut() {
    return false;
  },
  signingOut: false,
});
