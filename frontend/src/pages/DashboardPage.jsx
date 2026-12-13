import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import {
  createProject,
  getProjects,
  deleteProject,
  openSampleProject,
} from "../services/project.service";
import { deleteProjectFiles } from "../lib/storage/localProjectStore";
import SampleProjectCard from "../components/dashboard/SampleProjectCard";

import DashboardHeader from "../components/dashboard/DashboardHeader";
import CreateProjectCard from "../components/dashboard/CreateProjectCard";
import CreateProjectModal from "../components/dashboard/CreateProjectModal";
import ProjectList from "../components/dashboard/ProjectList";

export default function DashboardPage() {

  const navigate = useNavigate();

  const [projects, setProjects] =
    useState([]);

  const [loading, setLoading] =
    useState(true);

  const [openModal, setOpenModal] =
    useState(false);

  const [openingSample, setOpeningSample] =
    useState(false);

  const handleOpenSample = async () => {
    setOpeningSample(true);

    try {
      const response = await openSampleProject();
      navigate(`/projects/${response.data._id}`);
    } catch {
      toast.error("The live demo couldn't be opened. Try again in a moment.");
      setOpeningSample(false);
    }
  };

  useEffect(() => {

    const fetchProjects =
      async () => {

        try {

          const response =
            await getProjects();

          setProjects(
            response.data
          );

        } catch (error) {

          console.error(error);

          toast.error(
            "Unable to load projects"
          );

        } finally {

          setLoading(false);

        }

      };

    fetchProjects();

  }, []);

  const handleCreateProject =
    async (project) => {

      try {

        const response =
          await createProject(
            project
          );
          setProjects((previousProjects) => [
          response.data,
          ...previousProjects,
          ]);

        toast.success(
          "Project created successfully"
        );

        navigate(

          `/projects/${response.data._id}`,

          {
            replace: true,
          }

        );

      } catch (err) {

        toast.error(

          err.response?.data?.message ||

          "Unable to create project"

        );

      }

    };
    

    const handleDeleteProject =
  async (projectId) => {

    const confirmed =
      window.confirm(
        "Delete this project?"
      );

    if (!confirmed) {
      return;
    }

    try {

      await deleteProject(
        projectId
      );

      deleteProjectFiles(projectId).catch(() => {});

      setProjects((previous) =>
        previous.filter(
          (project) =>
            project._id !== projectId
        )
      );

      toast.success(
        "Project deleted"
      );

    } catch {

      toast.error(
        "Unable to delete project"
      );

    }

};
// The live demo has its own banner, so it isn't counted or listed.
const ownProjects =
  projects.filter((project) => !project.isSample);

const totalProjects =
  ownProjects.length;

// "Active" = has its data added; "Draft" = design only so far.
const activeProjects =
  ownProjects.filter((project) => project.excel?.uploaded).length;

const draftProjects =
  totalProjects - activeProjects;

const defaultCardSize = "54 x 86 mm";
  if (loading) {

    return (

      <div
  className="flex min-h-screen items-center justify-center"
  style={{
    background:"var(--background)",
    color:"var(--heading)",
  }}
>

  <div className="text-lg">

    Loading Dashboard...

  </div>

</div>

    );

  }

  return (

<div
  className="min-h-screen"
  style={{
    background:"var(--background)",
  }}
>

  <DashboardHeader />
<main className="mx-auto max-w-7xl px-6 pb-20 pt-8">
  

    {/* Hero */}

    <section className="mb-12">

      <p

        className="text-sm font-medium"

        style={{
          color:"var(--primary)",
        }}

      >

        Dashboard

      </p>

      <h1

        className="mt-3 text-3xl font-bold sm:text-5xl"

        style={{
          color:"var(--heading)",
        }}

      >

        My Projects

      </h1>

      <p

        className="mt-3 max-w-2xl text-base sm:mt-5 sm:text-lg"

        style={{
          color:"var(--muted)",
        }}

      >

        Create, manage and generate
        professional ID card projects.

      </p>

    </section>

    {/* Stats */}

    <section className="mb-10 grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">

      {[
        {
          label:"Projects",
          value:totalProjects,
        },
        {
          label:"Active",
          value:activeProjects,
        },
        {
          label:"Draft",
          value:draftProjects,
        },
        {
          label:"Default Card",
          value:defaultCardSize,
        },
      ].map(card=>(

        <div

          key={card.label}

          className="rounded-[24px] p-4 sm:p-7"

          style={{

            background:"var(--surface)",

            border:"1px solid var(--border)",

            boxShadow:"var(--shadow-sm)",

          }}

        >

          <p

            style={{
              color:"var(--muted)",
            }}

          >

            {card.label}

          </p>

          <h2

            className="mt-2 text-xl font-bold sm:mt-4 sm:text-3xl"

            style={{
              color:"var(--heading)",
            }}

          >

            {card.value}

          </h2>

        </div>

      ))}

    </section>

    <CreateProjectCard

      onClick={()=>
        setOpenModal(true)
      }

    />

    <SampleProjectCard
      onClick={handleOpenSample}
      loading={openingSample}
    />

    <div className="mt-12">

      <ProjectList

        projects={ownProjects}

        onDelete={
          handleDeleteProject
        }

      />

    </div>

  </main>

  <CreateProjectModal

    open={openModal}

    onClose={()=>
      setOpenModal(false)
    }

    onCreate={
      handleCreateProject
    }

  />

</div>

);

}