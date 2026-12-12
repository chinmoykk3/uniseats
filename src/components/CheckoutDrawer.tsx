import React, { useState } from 'react';
import { CheckCircle2, MapPin, QrCode, Trash2, X } from 'lucide-react';
import { formatINR } from '../data/stadiumData';
import { MatchInfo, SelectedSeatInfo } from '../types/stadium';

interface CheckoutDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  match: MatchInfo;
  selectedSeats: SelectedSeatInfo[];
  onRemoveSeat: (globalIndex: number) => void;
  onConfirmBooking: () => void;
}

export const CheckoutDrawer: React.FC<CheckoutDrawerProps> = ({
  isOpen,
  onClose,
  match,
  selectedSeats,
  onRemoveSeat,
  onConfirmBooking,
}) => {
  const [bookedPassId, setBookedPassId] = useState<string | null>(null);

  if (!isOpen) return null;

  const subtotal = selectedSeats.reduce((sum, s) => sum + s.priceINR, 0);
  const convenienceFee = Math.round(subtotal * 0.06);
  const total = subtotal + convenienceFee;

  const handleConfirm = () => {
    const passCode = `UNI-AMD-${Math.floor(100000 + Math.random() * 900000)}`;
    setBookedPassId(passCode);
    onConfirmBooking();
  };

  const handleClose = () => {
    setBookedPassId(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/60 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-md flex-col border-l border-white/15 bg-[#0b1019] text-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <div className="font-mono-tech text-xs font-bold tracking-wider text-amber-400 uppercase">
              UniSeats Match Pass
            </div>
            <h2 className="mt-0.5 text-base font-bold">
              {match.homeTeam} vs {match.awayTeam}
            </h2>
            <p className="text-xs text-slate-400">
              {match.venue}, {match.city}
            </p>
          </div>
          <button
            onClick={handleClose}
            className="rounded-lg border border-white/10 p-1.5 text-slate-400 transition hover:border-white/25 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {bookedPassId ? (
            <div className="flex flex-col items-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
              <CheckCircle2 className="h-12 w-12 text-emerald-400" />
              <h3 className="mt-3 text-lg font-extrabold text-white">
                Tickets Confirmed!
              </h3>
              <p className="mt-1 text-xs text-slate-300">
                Your Narendra Modi Stadium digital pass is ready. Seats have been reserved on the 3D map.
              </p>

              <div className="mt-5 flex w-full flex-col items-center rounded-xl border border-white/15 bg-black/50 p-4">
                <QrCode className="h-24 w-24 text-white" />
                <span className="font-mono-tech mt-3 text-xs font-bold tracking-widest text-amber-300">
                  {bookedPassId}
                </span>
                <span className="mt-1 text-[11px] text-slate-400">
                  {match.dateLabel}
                </span>
              </div>

              <button
                onClick={handleClose}
                className="mt-6 w-full rounded-xl bg-white py-2.5 text-xs font-bold text-slate-950 transition hover:bg-slate-200"
              >
                Back to 3D Stadium
              </button>
            </div>
          ) : selectedSeats.length === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center text-center">
              <p className="text-sm font-semibold text-slate-300">
                No seats selected yet
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                Click any stand in the 3D bowl, pick a seat to preview your sightline, and click "Buy This Seat".
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {selectedSeats.map((item) => (
                <div
                  key={item.globalIndex}
                  className="flex items-start justify-between rounded-xl border border-white/10 bg-white/[0.03] p-3.5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tech rounded bg-amber-400/20 px-1.5 py-0.5 text-[11px] font-bold text-amber-300">
                        SEC {item.section.code}
                      </span>
                      <span className="text-xs font-bold text-white">
                        Row {item.rowLabel} · Seat {item.seatNumber}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-300">
                      {item.section.standName} ({item.section.tier} Tier)
                    </div>
                    <div className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
                      <MapPin className="h-3 w-3 text-teal-400" />
                      Entry Gate {item.section.gateNumber} · {item.section.sightline}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className="font-mono-tech text-xs font-bold text-white">
                      {formatINR(item.priceINR)}
                    </span>
                    <button
                      onClick={() => onRemoveSeat(item.globalIndex)}
                      className="rounded p-1 text-slate-400 transition hover:bg-red-500/15 hover:text-red-400"
                      title="Remove seat"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Totals */}
        {!bookedPassId && selectedSeats.length > 0 && (
          <div className="border-t border-white/10 bg-black/40 px-6 py-4">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Seats ({selectedSeats.length})</span>
                <span>{formatINR(subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Stadium & Platform Fee (6%)</span>
                <span>{formatINR(convenienceFee)}</span>
              </div>
              <div className="flex justify-between border-t border-white/10 pt-2 text-sm font-bold text-white">
                <span>Total Payable</span>
                <span className="font-mono-tech text-amber-300">{formatINR(total)}</span>
              </div>
            </div>

            <button
              onClick={handleConfirm}
              className="mt-4 w-full rounded-xl bg-amber-400 py-3 text-xs font-extrabold tracking-wider text-slate-950 uppercase shadow-lg shadow-amber-500/20 transition hover:bg-amber-300"
            >
              Confirm & Generate Match Pass
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
