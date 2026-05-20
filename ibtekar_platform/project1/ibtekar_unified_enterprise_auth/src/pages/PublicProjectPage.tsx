import PublicProjectSharePage from "./PublicProjectSharePage";

interface PublicProjectPageProps {
  lang?: "ar" | "en" | "fr";
}

/**
 * Isolated public project page entrypoint.
 * The lang prop is accepted by the route layer so these pages can be lazy-loaded
 * independently without coupling them to the current platform layout/navigation.
 */
const PublicProjectPage = (_props: PublicProjectPageProps) => <PublicProjectSharePage />;

export default PublicProjectPage;
