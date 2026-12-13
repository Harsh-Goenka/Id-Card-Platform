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
export const createSampleProject =
  async () => {
    const response =
      await api.post(
        "/projects/sample"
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
