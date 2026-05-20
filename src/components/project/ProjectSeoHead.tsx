import type { ComponentProps } from "react";
import ProjectJsonLd from "@/components/ProjectJsonLd";

export type ProjectSeoHeadProps = ComponentProps<typeof ProjectJsonLd> & {
  /**
   * Keeps project SEO concerns isolated from the public page layout.
   * Runtime meta tags are still handled by the page until server-side/pre-rendering is introduced.
   */
};

const ProjectSeoHead = (props: ProjectSeoHeadProps) => <ProjectJsonLd {...props} />;

export default ProjectSeoHead;
