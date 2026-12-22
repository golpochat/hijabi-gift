'use client';

import { FormEvent, RefObject, useEffect, useRef, useState } from 'react';
import { SecondaryButton, fieldClass } from '@/components/dashboard-ui';

type Detected = { rawValue?: string };
type Detector = { detect: (source: CanvasImageSource) => Promise<Detected[]> };
type DetectorCtor = new (options?: { formats?: string[] }) => Detector;

function barcodeDetector() {
  const ctor = (window as Window & { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
  if (!ctor) return null;
  try {
    return new ctor({ formats: ['code_128', 'qr_code', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_39'] });
  } catch {
    return new ctor();
  }
}

export function ScanField({
  value,
  onChange,
  onScan,
  placeholder,
  ariaLabel,
  inputRef,
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  onScan: (code: string) => void;
  placeholder: string;
  ariaLabel: string;
  inputRef?: RefObject<HTMLInputElement | null>;
  autoFocus?: boolean;
}) {
  const localRef = useRef<HTMLInputElement>(null);
  const fieldRef = inputRef ?? localRef;
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const onScanRef = useRef(onScan);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  onScanRef.current = onScan;

  function stopCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setOpen(false);
  }

  useEffect(() => () => stopCamera(), []);

  useEffect(() => {
    if (!open) return;
    const video = videoRef.current;
    const detector = barcodeDetector();
    if (!video || !detector) return;
    let cancelled = false;
    let timer = 0;

    const tick = async () => {
      if (cancelled || video.readyState < 2) {
        timer = window.setTimeout(() => void tick(), 250);
        return;
      }
      try {
        const codes = await detector.detect(video);
        const code = codes.find((row) => row.rawValue?.trim())?.rawValue?.trim();
        if (code) {
          stopCamera();
          onScanRef.current(code);
          return;
        }
      } catch {
        // Keep scanning until a readable code appears or the operator stops.
      }
      timer = window.setTimeout(() => void tick(), 250);
    };

    void navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        video.srcObject = stream;
        return video.play();
      })
      .then(() => {
        if (!cancelled) void tick();
      })
      .catch(() => {
        if (!cancelled) {
          setError('Camera permission is needed to scan. The barcode scanner still works in the box.');
          stopCamera();
        }
      });

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      video.srcObject = null;
    };
  }, [open]);

  async function startCamera() {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('This device cannot open the camera. Use the barcode scanner in the box.');
      return;
    }
    if (!barcodeDetector()) {
      setError('This browser cannot read a barcode or QR with the camera. Use the barcode scanner, or Chrome on the phone.');
      return;
    }
    setOpen(true);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    onScan(value);
  }

  return (
    <div className="space-y-2">
      <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
        <input
          ref={fieldRef}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={fieldClass}
          placeholder={placeholder}
          aria-label={ariaLabel}
          autoFocus={autoFocus}
        />
        <SecondaryButton type="button" onClick={() => (open ? stopCamera() : void startCamera())}>
          {open ? 'Stop' : 'Scan'}
        </SecondaryButton>
      </form>
      {open ? (
        <div className="overflow-hidden rounded-2xl border border-ink/10 bg-ink">
          <video ref={videoRef} className="scan-camera" muted playsInline />
        </div>
      ) : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
    </div>
  );
}
