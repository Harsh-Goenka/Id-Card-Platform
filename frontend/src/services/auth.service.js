import api from "./api";

export const login = async (
  credentials
) => {

  const response =
    await api.post(

      "/auth/login",

      credentials

    );

  const token =
    response.data.data
      .accessToken;

  localStorage.setItem(
    "accessToken",
    token
  );

  return response.data;

};

export const register =
  async (userData) => {

    const response =
      await api.post(

        "/auth/register",

        userData

      );

    return response.data;

};

export const logout =
  async () => {

    await api.post(
      "/auth/logout"
    );

    

};

export const getMe =
  async () => {

    const response =
      await api.get(
        "/auth/me"
      );

    return response.data;

};

// Exchanges a Google ID token for a Card Engine session.
export const googleLogin =
  async (credential) => {
    const response =
      await api.post(
        "/auth/google",
        { credential }
      );

    localStorage.setItem(
      "accessToken",
      response.data.data.accessToken
    );

    return response.data;
};

const post = async (path, body) =>
  (await api.post(`/auth/${path}`, body)).data;

export const resendVerification = (email) =>
  post("resend-verification", { email });

export const verifyEmail = (token) =>
  post("verify-email", { token });

export const forgotPassword = (email) =>
  post("forgot-password", { email });

export const resetPassword = (token, password) =>
  post("reset-password", { token, password });

export const renameAccount = async (name) =>
  (await api.patch("/auth/me", { name })).data;

export const changePassword = (currentPassword, password) =>
  post("change-password", { currentPassword, password });

export const logoutAll = () => post("logout-all");

/** `confirmation` is the password, or the email of a Google-only account. */
export const deleteAccount = (confirmation) =>
  api.delete("/auth/me", { data: { confirmation } });

/** True once the emailed link was used, on this device or any other. */
export const isLinkUsed = async (watch) =>
  (await post("link-status", { watch })).data.used;
