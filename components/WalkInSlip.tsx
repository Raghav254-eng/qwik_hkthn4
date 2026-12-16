"use client";

import { useEffect } from "react";
import { QRCodeCanvas } from "qrcode.react";

export type WalkInSlipData = {
  number: number;
  name: string;
  token: string;
  shopName: string;
  peopleAhead: number;
  estimatedWaitMinutes: number;
  issuedAtLabel: string;
};

export default function WalkInSlip({
  slip,
  appUrl,
}: {
  slip: WalkInSlipData;
  appUrl: string;
}) {
  useEffect(() => {
    const cleanup = () => {
      document.body.classList.remove("printing-walkin-slip");
    };
    window.addEventListener("afterprint", cleanup);
    return () => {
      window.removeEventListener("afterprint", cleanup);
      cleanup();
    };
  }, []);

  function handlePrintSlip() {
    document.body.classList.add("printing-walkin-slip");
    window.print();
  }

  const trackUrl = `${appUrl}/t/${slip.token}`;

  return (
    <div
      id="walkin-slip"
      className="mx-auto mt-5 w-full max-w-[280px] rounded-xl border border-dashed border-zinc-400 bg-white p-5 text-center text-black"
    >
      <p className="text-sm font-bold uppercase tracking-wide">
        {slip.shopName}
      </p>
      <p className="mt-2 text-4xl font-black tracking-tight">
        Token {slip.number}
      </p>
      <p className="mt-1 text-base font-semibold">{slip.name}</p>
      <p className="mt-1 text-xs text-zinc-700">{slip.issuedAtLabel}</p>

      <div className="mt-3 border-y border-dashed border-zinc-300 py-2 text-xs">
        <p>
          People ahead: <span className="font-bold">{slip.peopleAhead}</span>
        </p>
        <p className="mt-0.5">
          Est. wait:{" "}
          <span className="font-bold">
            {slip.estimatedWaitMinutes === 0
              ? "Next up"
              : `~${slip.estimatedWaitMinutes} min`}
          </span>
        </p>
      </div>

      <div className="mt-4 flex justify-center">
        <QRCodeCanvas value={trackUrl} size={120} includeMargin />
      </div>
      <p className="mt-2 text-xs font-medium text-zinc-700">
        Scan to track on a phone
      </p>

      <button
        type="button"
        onClick={handlePrintSlip}
        className="no-print mt-4 min-h-[44px] w-full rounded-xl bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800"
      >
        Print slip
      </button>
    </div>
  );
}
