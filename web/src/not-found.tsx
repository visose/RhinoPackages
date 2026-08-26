import { mount } from "./mount";
import { Layout } from "./ui/shared/Layout";

function NotFoundPage() {
  return (
    <Layout>
      <section className="shadow-card mx-auto max-w-xl rounded-lg border border-gray-200 bg-white px-6 py-14 text-center sm:px-10">
        <p className="text-sm font-semibold tracking-[0.18em] text-gray-500 uppercase">404</p>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-gray-950">Page not found</h1>
        <p className="mt-3 text-sm leading-6 text-gray-600">
          The page may have moved, or the address may be incorrect.
        </p>
        <a
          href="/"
          className="mt-6 inline-flex rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-900 hover:bg-gray-50"
        >
          Browse packages
        </a>
      </section>
    </Layout>
  );
}

mount(<NotFoundPage />);
