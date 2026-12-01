
import Link from "next/link";

export const metadata = {
  title: "404 - Page Not Found",
  description: "The page you are looking for does not exist.",
};

export default function NotFound() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-950 px-6">

      {/* Background Glow */}
      <div className="absolute -top-40 -left-40 h-96 w-96 rounded-full bg-blue-600/20 blur-[120px]" />
      <div className="absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-purple-600/20 blur-[120px]" />

      {/* Content */}
      <div className="relative z-10 w-full max-w-2xl text-center">

        {/* 404 Number */}
        <div className="relative mb-8">
          <h1 className="select-none text-[150px] font-black leading-none tracking-tighter text-transparent bg-gradient-to-b from-blue-400 via-indigo-400 to-purple-500 bg-clip-text sm:text-[200px]">
            404
          </h1>

          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <div className="h-4 w-4 animate-ping rounded-full bg-blue-400/50" />
          </div>
        </div>

        {/* Heading */}
        <h2 className="mb-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Page Not Found
        </h2>

        {/* Description */}
        <p className="mx-auto max-w-md text-base leading-7 text-slate-400 sm:text-lg">
          Oops! The page you're looking for seems to have disappeared.
          It may have been moved, deleted, or the URL might be incorrect.
        </p>

        {/* Home Button */}
        <div className="mt-10">
          <Link
            href="/"
            className="group inline-flex items-center gap-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-8 py-4 text-sm font-semibold text-white shadow-xl shadow-blue-600/20 transition-all duration-300 hover:-translate-y-1 hover:scale-105 hover:shadow-blue-500/40"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="transition-transform duration-300 group-hover:-translate-x-1"
            >
              <path d="m3 10 9-7 9 7" />
              <path d="M9 21V12h6v9" />
            </svg>

            Go to Home
          </Link>
        </div>

        {/* Footer */}
        <p className="mt-16 text-xs font-medium tracking-widest text-slate-600">
          ERROR CODE : 404
        </p>

      </div>
    </main>
  );
}
