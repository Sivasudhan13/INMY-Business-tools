import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { Camera, Cable, ImagePlus, RefreshCw, Usb, X } from 'lucide-react';
import { playScanBeep } from '../lib/scannerUtils';

function createConfiguredReader() {
  const hints = new Map();
  hints.set(DecodeHintType.TRY_HARDER, true);
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [
    BarcodeFormat.QR_CODE,
    BarcodeFormat.CODE_128,
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.CODE_39,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
    BarcodeFormat.ITF,
    BarcodeFormat.CODABAR,
    BarcodeFormat.DATA_MATRIX,
  ]);
  return new BrowserMultiFormatReader(hints, {
    delayBetweenScanAttempts: 120,
    delayBetweenScanSuccess: 1200,
  });
}

export default function BarcodeScannerModal({
  title = 'Scan Barcode or QR Code',
  continuous = false,
  onDetected,
  onClose,
}) {
  const [mode, setMode] = useState('camera'); // 'camera' | 'cable'
  const [facingMode, setFacingMode] = useState('environment'); // 'environment' (Back) | 'user' (Front)
  const [cameras, setCameras] = useState([]);
  const [selectedCameraId, setSelectedCameraId] = useState('');
  const [cameraError, setCameraError] = useState('');
  const [cableInput, setCableInput] = useState('');
  const [serialStatus, setSerialStatus] = useState('');
  const [lastScanned, setLastScanned] = useState('');

  const videoRef = useRef(null);
  const controlsRef = useRef(null);
  const streamRef = useRef(null);
  const onDetectedRef = useRef(onDetected);
  const onCloseRef = useRef(onClose);
  const lastCodeTimeRef = useRef({ code: '', at: 0 });

  useEffect(() => {
    onDetectedRef.current = onDetected;
    onCloseRef.current = onClose;
  }, [onDetected, onClose]);

  useEffect(() => {
    if (mode !== 'camera') return;
    BrowserMultiFormatReader.listVideoInputDevices()
      .then((list) => setCameras(list || []))
      .catch(() => {});
  }, [mode]);

  useEffect(() => {
    if (mode !== 'camera') return;
    let cancelled = false;

    function stopTracks() {
      try {
        controlsRef.current?.stop();
      } catch {
        // ignore
      }
      controlsRef.current = null;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    }

    async function startCamera() {
      setCameraError('');
      stopTracks();

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera API unavailable. Open over HTTPS or localhost.');
        return;
      }

      const constraints = {
        audio: false,
        video: selectedCameraId
          ? {
              deviceId: { exact: selectedCameraId },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            }
          : {
              facingMode: { ideal: facingMode },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
      };

      try {
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        const videoEl = videoRef.current;
        if (!videoEl) return;
        videoEl.srcObject = stream;
        await videoEl.play();

        const reader = createConfiguredReader();
        const controls = await reader.decodeFromVideoElement(videoEl, (result) => {
          if (cancelled || !result) return;
          const decodedText = result.getText();
          if (!decodedText) return;

          const now = Date.now();
          if (
            lastCodeTimeRef.current.code === decodedText &&
            now - lastCodeTimeRef.current.at < 1500
          ) {
            return;
          }
          lastCodeTimeRef.current = { code: decodedText, at: now };
          playScanBeep();
          setLastScanned(decodedText);
          onDetectedRef.current?.(decodedText);
          if (!continuous) {
            stopTracks();
            onCloseRef.current?.();
          }
        });
        controlsRef.current = controls;
      } catch (err) {
        if (cancelled) return;
        setCameraError(
          err?.message ||
            'Could not access camera. Check browser permissions or switch Front/Back camera.'
        );
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      stopTracks();
    };
  }, [mode, facingMode, selectedCameraId, continuous]);

  async function handleImageScan(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError('');
    const objectUrl = URL.createObjectURL(file);
    try {
      const reader = createConfiguredReader();
      const result = await reader.decodeFromImageUrl(objectUrl);
      const decoded = result.getText();
      playScanBeep();
      setLastScanned(decoded);
      onDetectedRef.current?.(decoded);
      if (!continuous) onCloseRef.current?.();
    } catch {
      setCameraError('Could not detect a Barcode or QR Code in that image. Ensure the barcode has clear white margins.');
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
    e.target.value = '';
  }

  function handleCableSubmit(e) {
    e.preventDefault();
    const code = cableInput.trim();
    if (!code) return;
    playScanBeep();
    setLastScanned(code);
    onDetectedRef.current?.(code);
    setCableInput('');
    if (!continuous) onCloseRef.current?.();
  }

  async function handleConnectSerialScanner() {
    setCameraError('');
    if (!('serial' in navigator)) {
      setSerialStatus('Web Serial requires Chrome or Edge on Desktop (HTTPS/localhost).');
      return;
    }
    try {
      const port = await navigator.serial.requestPort();
      await port.open({ baudRate: 9600 });
      setSerialStatus('USB Serial scanner connected. Scan now...');
      const decoder = new TextDecoderStream();
      port.readable.pipeTo(decoder.writable);
      const reader = decoder.readable.getReader();
      let buffer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split(/[\r\n]+/);
        buffer = lines.pop() || '';
        for (const line of lines) {
          const code = line.trim();
          if (code) {
            playScanBeep();
            setLastScanned(code);
            onDetectedRef.current?.(code);
            if (!continuous) {
              reader.releaseLock();
              await port.close();
              onCloseRef.current?.();
              return;
            }
          }
        }
      }
    } catch (err) {
      setSerialStatus(err.message || 'Could not connect USB Serial scanner.');
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-base font-bold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3.5 p-4">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setCameraError('');
                setMode('camera');
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                mode === 'camera' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Camera className="h-4 w-4" />
              Mobile / Webcam
            </button>
            <button
              type="button"
              onClick={() => setMode('cable')}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                mode === 'cable' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Cable className="h-4 w-4" />
              USB / Cable Scanner
            </button>
          </div>

          {mode === 'camera' ? (
            <div className="space-y-3">
              {/* Back / Front Camera Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCameraId('');
                      setFacingMode('environment');
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                      !selectedCameraId && facingMode === 'environment'
                        ? 'bg-slate-900 text-white'
                        : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <RefreshCw className="h-3 w-3" />
                    Back Camera
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCameraId('');
                      setFacingMode('user');
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                      !selectedCameraId && facingMode === 'user'
                        ? 'bg-slate-900 text-white'
                        : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <RefreshCw className="h-3 w-3" />
                    Front Camera
                  </button>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                  <ImagePlus className="h-3.5 w-3.5" />
                  Scan Image
                  <input type="file" accept="image/*" className="hidden" onChange={handleImageScan} />
                </label>
              </div>

              {cameras.length > 1 && (
                <select
                  value={selectedCameraId}
                  onChange={(e) => setSelectedCameraId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
                >
                  <option value="">Auto ({facingMode === 'environment' ? 'Back' : 'Front'} Camera)</option>
                  {cameras.map((cam, idx) => (
                    <option key={cam.deviceId} value={cam.deviceId}>
                      {cam.label || `Camera ${idx + 1}`}
                    </option>
                  ))}
                </select>
              )}

              <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  autoPlay
                  className="h-64 w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="h-28 w-64 rounded-xl border-2 border-emerald-400/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.28)]" />
                </div>
              </div>

              {cameraError && (
                <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
                  {cameraError}
                </div>
              )}
              <p className="text-center text-[11px] text-slate-500">
                Full-frame TRY_HARDER decoding: QR Code, Code-128, EAN-13, EAN-8, Code-39 &amp; UPC.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <form onSubmit={handleCableSubmit} className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  USB / Bluetooth HID Cable Scanner (Auto-types &amp; presses Enter)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    autoFocus
                    value={cableInput}
                    onChange={(e) => setCableInput(e.target.value)}
                    placeholder="Scan with cable scanner..."
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
                  >
                    Apply
                  </button>
                </div>
              </form>

              <div className="border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={handleConnectSerialScanner}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Usb className="h-4 w-4" />
                  Connect Serial-Mode Cable Scanner (COM Port)
                </button>
                {serialStatus && (
                  <p className="mt-1.5 text-center text-xs text-slate-600">{serialStatus}</p>
                )}
              </div>
            </div>
          )}

          {lastScanned && (
            <div className="rounded-xl bg-emerald-50 px-3 py-2 text-center text-xs font-semibold text-emerald-700">
              Scanned: <span className="font-mono">{lastScanned}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
