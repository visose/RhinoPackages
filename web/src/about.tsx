import { mount } from "./mount";
import { Layout } from "./ui/shared/Layout";

function AboutPage() {
  return (
    <Layout page="about">
      <article className="shadow-card mx-auto max-w-2xl rounded-lg border border-gray-200 bg-white p-6 sm:p-9">
        <h1 className="text-2xl font-semibold tracking-tight text-gray-950">
          About Rhino Packages
        </h1>
        <div className="mt-5 space-y-4 text-sm leading-7 text-gray-700">
          <p>
            Rhino Packages is an independent, searchable catalog of extensions for Rhino 8,
            McNeel&apos;s 3D CAD software. It uses package data published to Rhino&apos;s official
            Yak registry and also shows compatibility with Rhino 7 and Rhino 9 when available.
          </p>
          <p>
            Package metadata belongs to its publishers and is refreshed automatically from Yak.
            Packages are installed through Rhino using the{" "}
            <code className="rounded bg-gray-100 px-1 py-0.5 text-xs">rhino://</code> links on the
            catalog page.
          </p>
          <p>
            This is an open-source project, not an official McNeel website. For questions or
            support, use the package homepage or contact its publisher.
          </p>
        </div>
        <div className="mt-7 flex flex-wrap gap-4 text-sm font-semibold">
          <a
            href="https://github.com/visose/RhinoPackages"
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            View source on GitHub
          </a>
          <a href="https://www.rhino3d.com/" target="_blank" rel="noreferrer" className="underline">
            Visit Rhino
          </a>
        </div>
      </article>
    </Layout>
  );
}

mount(<AboutPage />);
