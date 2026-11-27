import Link from "next/link";

export default function Home() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-[15px]">
      <Link href="/proto/listening" className="underline underline-offset-4">
        Prototype: listening → keranjang
      </Link>
    </main>
  );
}
