'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { QRCodeSVG, QRCodeCanvas } from 'qrcode.react';
import { Check, Copy, QrCode, Sparkles, Camera, Printer } from 'lucide-react';
import { generateWishWingSignature } from '@/lib/wishPattern';
import { ARButterflyView } from '@/components/ARButterflyView';

interface WishUniqueEmblemProps {
  wishId: string;
  slug?: string | null;
  shareUrl: string;
  isGolden?: boolean;
  voiceWaveform?: number[] | null;
  arAvailable?: boolean;
  toName?: string;
  fromName?: string;
}

export function WishUniqueEmblem({
  wishId,
  slug,
  shareUrl,
  isGolden = false,
  voiceWaveform = null,
  arAvailable = true,
  toName,
  fromName,
}: WishUniqueEmblemProps) {
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [showAr, setShowAr] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const qrCanvasHostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (arAvailable && typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('ar') === '1') {
        setShowAr(true);
      }
    }
  }, [arAvailable]);

  const signature = useMemo(
    () => generateWishWingSignature(wishId, slug, voiceWaveform),
    [wishId, slug, voiceWaveform]
  );

  const resolvedUrl = useMemo(() => {
    if (shareUrl.startsWith('http')) return shareUrl;
    if (typeof window !== 'undefined') {
      return `${window.location.origin}${shareUrl}`;
    }
    return `https://onewishes.com${shareUrl}`;
  }, [shareUrl]);

  const qrUrl = useMemo(() => {
    if (!arAvailable) return resolvedUrl;
    const sep = resolvedUrl.includes('?') ? '&' : '?';
    return `${resolvedUrl}${sep}ar=1`;
  }, [resolvedUrl, arAvailable]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(resolvedUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleDownloadPdf = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [105, 148] });

      // Crisp Black & White Printable Card (no private message)
      doc.setFillColor(255, 255, 255);
      doc.rect(0, 0, 105, 148, 'F');

      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.7);
      doc.rect(6, 6, 93, 136);
      doc.setLineWidth(0.25);
      doc.rect(8.5, 8.5, 88, 131);

      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('ONEWISHES', 52.5, 20, { align: 'center' });

      doc.setFont('courier', 'bold');
      doc.setFontSize(13);
      doc.text(signature.wishNumber, 52.5, 29, { align: 'center' });

      doc.setLineWidth(0.2);
      doc.line(22, 34, 83, 34);

      doc.setFont('times', 'normal');
      doc.setFontSize(12);
      if (toName) {
        doc.text(`For ${toName}`, 52.5, 43, { align: 'center', maxWidth: 78 });
      }
      if (fromName) {
        doc.setFontSize(9.5);
        doc.text(`From ${fromName}`, 52.5, 50, { align: 'center', maxWidth: 78 });
      }

      const canvas = qrCanvasHostRef.current?.querySelector('canvas');
      if (canvas) {
        const qrDataUrl = canvas.toDataURL('image/png');
        doc.addImage(qrDataUrl, 'PNG', 27.5, 58, 50, 50);
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.text('Scan QR to open your wish & AR butterfly', 52.5, 118, { align: 'center' });

      doc.setFont('courier', 'normal');
      doc.setFontSize(7.5);
      doc.text('onewishes.com', 52.5, 131, { align: 'center' });

      const cleanId = signature.wishNumber.replace(/[^a-zA-Z0-9-]/g, '');
      doc.save(`onewishes-card-${cleanId}.pdf`);
    } catch (err) {
      console.error('PDF card generation failed:', err);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const accentText = isGolden ? 'text-[#E5C158]' : 'text-[#FAFAFA]';
  const accentBorder = isGolden ? 'border-[#E5C158]/30' : 'border-[#2A2A2A]';
  const accentBg = isGolden ? 'bg-[#E5C158]/10' : 'bg-[#161616]';
  const wingFill = isGolden ? '#E5C158' : '#FAFAFA';
  const veinStroke = isGolden ? '#0A0906' : '#050505';
  const qrFg = isGolden ? '#E5C158' : '#FAFAFA';

  return (
    <div
      className={`rounded-2xl border ${accentBorder} bg-[#0D0D0D]/90 p-5 sm:p-6 space-y-4`}
      data-testid="wish-unique-emblem"
    >
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div
            className={`w-16 h-14 rounded-xl border ${accentBorder} ${accentBg} flex items-center justify-center shrink-0 p-1.5`}
            title={`Unique wing pattern for ${signature.wishNumber}`}
          >
            <svg
              viewBox="0 0 120 96"
              className="w-full h-full"
              aria-label={`Unique Monarch wing pattern ${signature.wishNumber}`}
            >
              {/* Left Forewing & Hindwing */}
              <g transform={`rotate(${signature.veinAngleOffset} 60 48)`}>
                <path
                  d="M58 46 C44 18, 12 8, 6 24 C2 36, 18 52, 56 50 Z"
                  fill={wingFill}
                  fillOpacity={signature.cellOpacity}
                  stroke={wingFill}
                  strokeWidth="1.5"
                />
                <path
                  d="M56 52 C34 52, 16 64, 22 80 C28 92, 50 82, 57 58 Z"
                  fill={wingFill}
                  fillOpacity={signature.cellOpacity * 0.85}
                  stroke={wingFill}
                  strokeWidth="1.5"
                />
                {/* Right Forewing & Hindwing (symmetric mirror) */}
                <path
                  d="M62 46 C76 18, 108 8, 114 24 C118 36, 102 52, 64 50 Z"
                  fill={wingFill}
                  fillOpacity={signature.cellOpacity}
                  stroke={wingFill}
                  strokeWidth="1.5"
                />
                <path
                  d="M64 52 C86 52, 104 64, 98 80 C92 92, 70 82, 63 58 Z"
                  fill={wingFill}
                  fillOpacity={signature.cellOpacity * 0.85}
                  stroke={wingFill}
                  strokeWidth="1.5"
                />
                {/* Deterministic wing veins & spots */}
                {signature.spots.map((spot, idx) => (
                  <React.Fragment key={idx}>
                    <circle
                      cx={60 - spot.cx * 0.52}
                      cy={12 + spot.cy * 0.72}
                      r={spot.r * 0.6}
                      fill={veinStroke}
                      opacity={0.75}
                    />
                    <circle
                      cx={60 + spot.cx * 0.52}
                      cy={12 + spot.cy * 0.72}
                      r={spot.r * 0.6}
                      fill={veinStroke}
                      opacity={0.75}
                    />
                  </React.Fragment>
                ))}
              </g>
              {/* Thorax & antennae */}
              <ellipse cx="60" cy="52" rx="2.5" ry="14" fill={wingFill} />
              <path
                d="M59 38 Q53 26 48 24 M61 38 Q67 26 72 24"
                stroke={wingFill}
                strokeWidth="1.2"
                fill="none"
                strokeLinecap="round"
              />
            </svg>
          </div>

          <div className="text-center sm:text-left">
            <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#737373]">
              <Sparkles className={`w-3 h-3 ${accentText}`} />
              <span>Unique Wing Signature</span>
            </div>
            <p
              className={`font-mono text-sm sm:text-base font-semibold tracking-wider mt-0.5 ${accentText}`}
              data-testid="wish-unique-number"
            >
              {signature.wishNumber}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-center">
          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border ${accentBorder} bg-[#161616] hover:bg-[#1F1F1F] text-xs font-medium text-[#FAFAFA] transition-colors`}
          >
            {copied ? (
              <>
                <Check className={`w-3.5 h-3.5 ${accentText}`} />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[#A3A3A3]" />
                <span>Copy Link</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowQr((prev) => !prev)}
            aria-expanded={showQr}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border ${accentBorder} bg-[#161616] hover:bg-[#1F1F1F] text-xs font-medium text-[#FAFAFA] transition-colors`}
          >
            <QrCode className={`w-3.5 h-3.5 ${accentText}`} />
            <span>{showQr ? 'Hide QR' : 'QR Code'}</span>
          </button>

          {arAvailable && (
            <button
              type="button"
              onClick={() => setShowAr(true)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border ${accentBorder} bg-[#161616] hover:bg-[#1F1F1F] text-xs font-medium text-[#FAFAFA] transition-colors`}
            >
              <Camera className={`w-3.5 h-3.5 ${accentText}`} />
              <span>AR</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={downloadingPdf}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border ${accentBorder} bg-[#161616] hover:bg-[#1F1F1F] text-xs font-medium text-[#FAFAFA] transition-colors disabled:opacity-50`}
          >
            <Printer className={`w-3.5 h-3.5 ${accentText}`} />
            <span>{downloadingPdf ? 'PDF...' : 'PDF Card'}</span>
          </button>
        </div>
      </div>

      {/* Hidden B&W QR canvas used for printable PDF export */}
      <div ref={qrCanvasHostRef} className="hidden" aria-hidden="true">
        <QRCodeCanvas value={qrUrl} size={240} bgColor="#FFFFFF" fgColor="#000000" level="M" />
      </div>

      {showQr && (
        <div
          className="pt-4 border-t border-[#2A2A2A]/70 flex flex-col items-center gap-2.5"
          data-testid="wish-qr-container"
        >
          <div className="p-3 rounded-xl bg-[#050505] border border-[#2A2A2A]">
            <QRCodeSVG
              value={qrUrl}
              size={140}
              bgColor="#050505"
              fgColor={qrFg}
              level="M"
              includeMargin={false}
            />
          </div>
          <p className="text-[11px] text-[#737373] font-mono break-all text-center max-w-xs">
            {qrUrl}
          </p>
        </div>
      )}

      <ARButterflyView
        isOpen={showAr}
        onClose={() => setShowAr(false)}
        isGolden={isGolden}
        wishNumber={signature.wishNumber}
      />
    </div>
  );
}
