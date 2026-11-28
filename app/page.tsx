import OrderScreen from "@/components/order/order-screen";

export default function Home() {
  return (
    <main className="fixed inset-x-0 top-0 h-dvh" style={{ transform: "translate3d(0, var(--vvtop, 0px), 0)" }}>
      <OrderScreen />
    </main>
  );
}
