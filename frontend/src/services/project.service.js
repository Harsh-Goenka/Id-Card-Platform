import api from "./api";

export const createProject =
  async (project) => {

    const response =
      await api.post(

        "/projects",

        project

      );

    return response.data;

};

export const getProjects =
  async () => {

    const response =
      await api.get(

        "/projects"

      );

    return response.data;

};

export const getProject =
  async (projectId) => {

    const response =
      await api.get(

        `/projects/${projectId}`

      );

    return response.data;

};

export const saveLayout =
  async (

    projectId,

    objects

  ) => {

    const response =
      await api.put(

        `/projects/${projectId}/layout`,

        {

          objects,

        }

      );

    return response.data;

};

export const deleteProject =
  async (projectId) => {

    const response =
      await api.delete(

        `/projects/${projectId}`

      );

    return response.data;

};

// Last-chance save while the tab is closing or reloading. Uses fetch
// with keepalive so the request outlives the page (axios can't do this).
export const saveLayoutOnExit =
  (
    projectId,
    objects
  ) => {
    const token =
      localStorage.getItem(
        "accessToken"
      );

    if (!token) return;

    fetch(
      `${import.meta.env.VITE_API_URL}/api/projects/${projectId}/layout`,
      {
        method: "PUT",
        keepalive: true,
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ objects }),
      }
    ).catch(() => {});
};

// Returns the user's sample project, creating it the first time.
export const openSampleProject = async () => {
  const response = await api.post("/projects/sample");
  return response.data;
};

// Records which files are loaded (names, column headers, counts only:
// the files themselves stay on the user's device).
export const saveAssetInfo = async (projectId, info) => {
  const response = await api.patch(`/projects/${projectId}/assets`, info);
  return response.data;
};

// Saves one- or two-sided cards and/or print sheet settings.
export const saveProjectSettings = async (projectId, settings) => {
  const response = await api.patch(`/projects/${projectId}/settings`, settings);
  return response.data;
};
