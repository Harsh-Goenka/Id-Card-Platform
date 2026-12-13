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
// Starts a guest session with a ready-to-generate sample project.
export const startDemo =
  async () => {
    const response =
      await api.post(
        "/auth/demo"
      );

    localStorage.setItem(
      "accessToken",
      response.data.data.accessToken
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
