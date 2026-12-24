import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-6 py-24 text-center">
      <h1 className="titre">Cette page n&apos;existe pas</h1>
      <p className="mt-4 text-lg text-muted">L&apos;article a peut-être quitté la collection, ou l&apos;adresse contient une erreur.</p>
      <Link href="/catalogue" className="btn-achat mt-8">Voir la collection</Link>
    </div>
  );
}
