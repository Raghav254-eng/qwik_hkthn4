"use client";

import { useRef } from "react";
import { QRCodeCanvas } from "qrcode.react";

export default function ShopQrCard({
  shopName,
  slug,
  joinUrl,
}: {
  shopName: string;
  slug: string;
  joinUrl: string;
}) {
  const qrWrapperRef = useRef<HTMLDivElement>(null);

  function handleDownload() {
    const canvas = qrWrapperRef.current?.querySelector("canvas");
    if (!canvas) return;

    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = `${slug}-qr.png`;
    link.click();
  }

  return (
    <div className="qr-print-card flex flex-col items-center text-center">
      <h2 className="text-lg font-bold text-zinc-900">{shopName}</h2>
      <p className="mt-1 text-xs text-zinc-500">Scan to join the queue</p>

      <div
        ref={qrWrapperRef}
        className="mt-4 rounded-xl border border-zinc-200 bg-white p-3"
      >
        <QRCodeCanvas value={joinUrl} size={200} includeMargin />
      </div>

      <p className="mt-3 break-all text-xs text-zinc-600">{joinUrl}</p>

      <div className="no-print mt-5 flex w-full flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={() => window.print()}
          className="min-h-[44px] flex-1 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
        >
          Print
        </button>
        <button
          type="button"
          onClick={handleDownload}
          className="min-h-[44px] flex-1 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-900 transition-colors hover:bg-zinc-100"
        >
          Download image
        </button>
      </div>
    </div>
  );
}
