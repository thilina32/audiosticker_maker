"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  clearLocalEditorSession,
  getLocalEditorSession,
  loadMediaBlob,
  setPresetEditorSession,
  setUploadedEditorSession,
} from "@/lib/local-editor-session";
import {
  MAX_CLIP_DURATION,
  MIN_CLIP_DURATION,
  STICKER_SIZE,
  formatBytes,
} from "@/lib/editor-constants";
import { processStickerExport } from "@/lib/ffmpeg-client";
import { StickerCanvas } from "@/components/editor/StickerCanvas";
import { TimelineTrimmer } from "@/components/editor/TimelineTrimmer";
import { EditorSidebar } from "@/components/editor/EditorSidebar";
import { CustomSendWhatsAppModal } from "@/components/editor/CustomSendWhatsAppModal";

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2500);
}

export default function EditPage() {
  const router = useRouter();
  const videoRef = useRef(null);
  const audioRef = useRef(null);

  const [isInitializing, setIsInitializing] = useState(true);
  const [sessionMeta, setSessionMeta] = useState(null);
  const [sourceType, setSourceType] = useState("empty"); // "video" | "image" | "demo" | "blank" | "empty"

  const [mediaFile, setMediaFile] = useState(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [videoDims, setVideoDims] = useState({
    width: STICKER_SIZE,
    height: STICKER_SIZE,
  });

  // Framing (pan & zoom)
  const [videoPan, setVideoPan] = useState({ x: 0, y: 0 });
  const [videoZoom, setVideoZoom] = useState(1);

  // Playback & timeline trimming (strict max 5s)
  const [mediaDuration, setMediaDuration] = useState(10);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(10);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true); // starts muted for reliable browser autoplay; user can unmute anytime

  // Custom / Replaced Audio
  const [audioSource, setAudioSource] = useState("video"); // "video" | "custom" | "none"
  const [customAudioFile, setCustomAudioFile] = useState(null);
  const [customAudioUrl, setCustomAudioUrl] = useState("");
  const [customAudioDuration, setCustomAudioDuration] = useState(0);
  const [customAudioStart, setCustomAudioStart] = useState(0);

  // Shape & Border
  const [shape, setShape] = useState("round"); // "square" | "round" | "circle"
  const [borderWidth, setBorderWidth] = useState(6);
  const [borderColor, setBorderColor] = useState("#ffffff");

  // Text Overlay Layers
  const [textLayers, setTextLayers] = useState([]);
  const [selectedTextId, setSelectedTextId] = useState(null);

  // FFmpeg Compression & Quality
  const [fps, setFps] = useState(12);
  const [quality, setQuality] = useState(65);
  const [autoFit500Kb, setAutoFit500Kb] = useState(true);
  const [audioSampleRate, setAudioSampleRate] = useState(16000);
  const [audioChannels, setAudioChannels] = useState(1);
  const [audioBitDepth, setAudioBitDepth] = useState(16);

  // Export State
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState("");
  const [exportError, setExportError] = useState("");
  const [exportResult, setExportResult] = useState(null);
  const [renderedSignature, setRenderedSignature] = useState("");
  const [waModalOpen, setWaModalOpen] = useState(false);

  // Load existing local session on mount (or open ready-to-upload studio if visited directly)
  useEffect(() => {
    let active = true;
    let createdUrl = "";

    async function init() {
      const meta = getLocalEditorSession();
      if (!meta) {
        if (active) {
          setSourceType("empty");
          setIsInitializing(false);
        }
        return;
      }

      if (meta.source === "upload") {
        const blob = await loadMediaBlob();
        if (!blob) {
          await clearLocalEditorSession();
          if (active) {
            setSourceType("empty");
            setIsInitializing(false);
          }
          return;
        }
        createdUrl = URL.createObjectURL(blob);
        if (active) {
          setSessionMeta(meta);
          setMediaFile(blob);
          if (meta.mediaType === "video") {
            setVideoUrl(createdUrl);
            setImageUrl("");
            setSourceType("video");
            setAudioSource("video");
          } else {
            setImageUrl(createdUrl);
            setVideoUrl("");
            setSourceType("image");
            setMediaDuration(3);
            setTrimStart(0);
            setTrimEnd(3);
            setAudioSource("none");
          }
          setIsInitializing(false);
        }
      } else if (meta.source === "demo") {
        if (active) {
          setSessionMeta(meta);
          setSourceType("demo");
          setMediaDuration(4);
          setTrimStart(0);
          setTrimEnd(3);
          setAudioSource("video");
          setIsInitializing(false);
        }
      } else {
        if (active) {
          setSessionMeta(meta);
          setSourceType("blank");
          setMediaDuration(3);
          setTrimStart(0);
          setTrimEnd(3);
          setAudioSource("none");
          setIsInitializing(false);
        }
      }
    }

    init();

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, []);

  // Pause video/audio elements immediately and sync React playback state
  const pauseMediaElements = useCallback(() => {
    try {
      videoRef.current?.pause();
    } catch {
      // Ignore media cleanup errors
    }
    try {
      audioRef.current?.pause();
    } catch {
      // Ignore media cleanup errors
    }
  }, []);

  const stopPlayback = useCallback(() => {
    pauseMediaElements();
    setIsPlaying(false);
  }, [pauseMediaElements]);

  // Stop playback when the page loses focus, is hidden, or unmounts (route change)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopPlayback();
      }
    };
    const handleWindowBlur = () => {
      stopPlayback();
    };
    const handlePageHide = () => {
      stopPlayback();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("pagehide", handlePageHide);
      pauseMediaElements();
    };
  }, [stopPlayback, pauseMediaElements]);

  // Ensure media stays paused whenever the send pop-up modal is open
  useEffect(() => {
    if (waModalOpen) {
      pauseMediaElements();
    }
  }, [waModalOpen, pauseMediaElements]);

  // Revoke custom audio URL on change/unmount
  useEffect(() => {
    return () => {
      if (customAudioUrl) URL.revokeObjectURL(customAudioUrl);
    };
  }, [customAudioUrl]);

  const handleUploadMediaFile = async (file) => {
    if (!file) return;
    const isVideo = file.type.startsWith("video/");
    const isImage = file.type.startsWith("image/");
    if (!isVideo && !isImage) return;

    setExportError("");
    setExportResult(null);

    if (videoUrl) URL.revokeObjectURL(videoUrl);
    if (imageUrl) URL.revokeObjectURL(imageUrl);

    const meta = await setUploadedEditorSession(file);
    const nextUrl = URL.createObjectURL(file);

    setSessionMeta(meta);
    setMediaFile(file);
    setVideoPan({ x: 0, y: 0 });
    setVideoZoom(1);
    setIsPlaying(true);

    if (isVideo) {
      setVideoUrl(nextUrl);
      setImageUrl("");
      setSourceType("video");
      if (audioSource === "none") setAudioSource("video");
    } else {
      setImageUrl(nextUrl);
      setVideoUrl("");
      setSourceType("image");
      setMediaDuration(3);
      setTrimStart(0);
      setTrimEnd(3);
      if (audioSource === "video") setAudioSource("none");
    }
  };

  const handleLoadDemo = async () => {
    setExportError("");
    setExportResult(null);
    const meta = await setPresetEditorSession("demo");
    setSessionMeta(meta);
    setMediaFile(null);
    setVideoPan({ x: 0, y: 0 });
    setVideoZoom(1);
    setSourceType("demo");
    setMediaDuration(4);
    setTrimStart(0);
    setTrimEnd(3);
    setAudioSource("video");
    setIsPlaying(true);
  };

  const handleVideoMetadata = useCallback(({ width, height, duration }) => {
    setVideoDims({ width, height });
    const safeDur = Math.max(MIN_CLIP_DURATION, duration || 10);
    setMediaDuration(safeDur);
    setTrimStart(0);
    setTrimEnd(+Math.min(MAX_CLIP_DURATION, safeDur).toFixed(2));
    setCurrentTime(0);
  }, []);

  const handleTrimChange = useCallback((nextStart, nextEnd) => {
    setTrimStart(nextStart);
    setTrimEnd(nextEnd);
    if (videoRef.current) {
      const cur = videoRef.current.currentTime;
      if (cur < nextStart || cur > nextEnd) {
        videoRef.current.currentTime = nextStart;
      }
    }
  }, []);

  const handleSeek = useCallback((t) => {
    setCurrentTime(t);
    if (videoRef.current) {
      videoRef.current.currentTime = t;
    }
  }, []);

  const handleCustomAudioUpload = (file) => {
    if (!file) return;
    if (customAudioUrl) URL.revokeObjectURL(customAudioUrl);
    const url = URL.createObjectURL(file);
    setCustomAudioFile(file);
    setCustomAudioUrl(url);
    setCustomAudioStart(0);
    setAudioSource("custom");
    setIsMuted(false);

    const probe = document.createElement("audio");
    probe.src = url;
    probe.onloadedmetadata = () => {
      setCustomAudioDuration(probe.duration || 5);
    };
  };

  const handleAddTextLayer = () => {
    const id = `txt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const newLayer = {
      id,
      text: "WHEN THE BEAT DROPS",
      fontId: "bangers",
      color: "#ffffff",
      strokeColor: "#000000",
      strokeWidth: 4,
      x: STICKER_SIZE / 2,
      y: textLayers.length === 0 ? 415 : STICKER_SIZE / 2,
      scale: 0.9,
      rotation: 0,
    };
    setTextLayers((prev) => [...prev, newLayer]);
    setSelectedTextId(id);
  };

  const handleUpdateTextLayer = useCallback((id, patch) => {
    setTextLayers((prev) =>
      prev.map((layer) => (layer.id === id ? { ...layer, ...patch } : layer))
    );
  }, []);

  const handleDeleteTextLayer = (id) => {
    setTextLayers((prev) => prev.filter((l) => l.id !== id));
    if (selectedTextId === id) {
      setSelectedTextId(null);
    }
  };

  const handleExitToHome = async () => {
    stopPlayback();
    await clearLocalEditorSession();
    router.push("/");
  };

  const currentSignature = useMemo(
    () =>
      JSON.stringify({
        sourceType,
        fileName: sessionMeta?.fileName,
        fileSize: sessionMeta?.fileSize,
        videoPan,
        videoZoom,
        trimStart,
        trimEnd,
        shape,
        borderWidth,
        borderColor,
        textLayers,
        fps,
        quality,
        autoFit500Kb,
        audioSource,
        customAudioName: customAudioFile?.name || "",
        customAudioSize: customAudioFile?.size || 0,
        customAudioStart,
        audioSampleRate,
        audioChannels,
        audioBitDepth,
      }),
    [
      sourceType,
      sessionMeta,
      videoPan,
      videoZoom,
      trimStart,
      trimEnd,
      shape,
      borderWidth,
      borderColor,
      textLayers,
      fps,
      quality,
      autoFit500Kb,
      audioSource,
      customAudioFile,
      customAudioStart,
      audioSampleRate,
      audioChannels,
      audioBitDepth,
    ]
  );

  const isResultStale =
    Boolean(exportResult) && renderedSignature !== currentSignature;

  const ensureRenderedExport = async () => {
    if (exportResult && !isResultStale) {
      return exportResult;
    }

    setIsExporting(true);
    setExportError("");
    setExportProgress(0.05);
    setExportStatus("Starting FFmpeg WASM...");

    try {
      const result = await processStickerExport({
        sourceType,
        videoFile: sourceType === "video" ? mediaFile : null,
        imageFile: sourceType === "image" ? mediaFile : null,
        videoDims,
        videoPan,
        videoZoom,
        trimStart,
        trimEnd,
        shape,
        borderWidth,
        borderColor,
        textLayers,
        fps,
        quality,
        autoFit500Kb,
        audioSource,
        customAudioFile,
        customAudioStart,
        audioSampleRate,
        audioChannels,
        audioBitDepth,
        onStatus: setExportStatus,
        onProgress: setExportProgress,
      });
      setExportResult(result);
      setRenderedSignature(currentSignature);
      return result;
    } catch (err) {
      setExportError(err?.message || "Failed to encode sticker.");
      return null;
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadWebp = async () => {
    const res = await ensureRenderedExport();
    if (res?.webpBlob) {
      triggerBlobDownload(res.webpBlob, "audiosticker-512x512.webp");
    }
  };

  const handleDownloadWav = async () => {
    const res = await ensureRenderedExport();
    if (res?.wavBlob) {
      triggerBlobDownload(res.wavBlob, "audiosticker-audio.wav");
    } else if (res && !res.wavBlob) {
      setExportError(
        res.audioWarning || "No audio available to export. Try adding custom audio."
      );
    }
  };

  const handleOpenWhatsAppModal = async () => {
    stopPlayback();
    const res = await ensureRenderedExport();
    if (res?.webpBlob) {
      stopPlayback();
      setWaModalOpen(true);
    }
  };

  const clipDuration = Math.max(0.5, Math.min(MAX_CLIP_DURATION, trimEnd - trimStart));

  if (isInitializing) {
    return (
      <div className="min-h-[65vh] flex items-center justify-center px-4">
        <div className="clay-card max-w-md w-full p-8 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-3xl clay-btn-violet flex items-center justify-center text-3xl animate-squish">
            🎛️
          </div>
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            Opening Sticker Studio...
          </h1>
          <p className="text-sm font-semibold text-[var(--text-secondary)]">
            Preparing your local browser canvas and FFmpeg engine.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-5">
      {/* Studio Top Bar */}
      <header className="clay-card p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleExitToHome}
            className="clay-pill px-3.5 py-2 text-xs sm:text-sm font-extrabold text-[var(--text-primary)] cursor-pointer"
          >
            ← Home
          </button>
          <div>
            <h1 className="font-display text-base sm:text-xl font-bold text-[var(--text-primary)] leading-tight">
              Video-to-WhatsApp Sticker Studio
            </h1>
            <p className="text-[11px] sm:text-xs font-bold text-emerald-600 dark:text-emerald-400">
              🔒 Client-Side FFmpeg WASM • 512×512 WebP + Trimmed WAV
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sessionMeta && (
            <span className="clay-inset px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-extrabold text-[var(--text-secondary)] max-w-[200px] truncate">
              {sessionMeta.fileName}
              {sessionMeta.fileSize ? ` (${formatBytes(sessionMeta.fileSize)})` : ""}
            </span>
          )}
          <label className="clay-btn-sky px-4 py-2 rounded-full text-xs font-extrabold cursor-pointer">
            📁 {sourceType === "empty" ? "Upload Video" : "Change Video"}
            <input
              type="file"
              accept="video/*,image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleUploadMediaFile(file);
                e.target.value = "";
              }}
            />
          </label>
        </div>
      </header>

      {/* Main Editor Workspace: Central Canvas + Responsive Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        <div className="lg:col-span-7">
          <StickerCanvas
            sourceType={sourceType}
            videoUrl={videoUrl}
            imageUrl={imageUrl}
            customAudioUrl={customAudioUrl}
            videoRef={videoRef}
            audioRef={audioRef}
            videoDims={videoDims}
            onVideoMetadata={handleVideoMetadata}
            videoPan={videoPan}
            setVideoPan={setVideoPan}
            videoZoom={videoZoom}
            setVideoZoom={setVideoZoom}
            trimStart={trimStart}
            trimEnd={trimEnd}
            customAudioStart={customAudioStart}
            audioSource={audioSource}
            isPlaying={isPlaying}
            setIsPlaying={setIsPlaying}
            isMuted={isMuted}
            setIsMuted={setIsMuted}
            onCurrentTimeChange={setCurrentTime}
            shape={shape}
            borderWidth={borderWidth}
            borderColor={borderColor}
            textLayers={textLayers}
            selectedTextId={selectedTextId}
            onSelectText={setSelectedTextId}
            onUpdateTextLayer={handleUpdateTextLayer}
            onUploadFile={handleUploadMediaFile}
            onLoadDemo={handleLoadDemo}
          >
            {/* Bottom Video & Audio Timeline Trimmer (Max 5 Seconds) */}
      <div className="z-30">
        <TimelineTrimmer
          videoUrl={videoUrl}
          sourceType={sourceType}
          duration={mediaDuration}
          trimStart={trimStart}
          trimEnd={trimEnd}
          currentTime={currentTime}
          onTrimChange={handleTrimChange}
          onSeek={handleSeek}
          isPlaying={isPlaying}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          audioSource={audioSource}
          onAudioSourceChange={(mode) => {
            setAudioSource(mode);
            if (mode !== "none") setIsMuted(false);
          }}
          customAudioFile={customAudioFile}
          customAudioDuration={customAudioDuration}
          customAudioStart={customAudioStart}
          onCustomAudioStartChange={setCustomAudioStart}
          onCustomAudioUpload={handleCustomAudioUpload}
        />
      </div>

          </StickerCanvas>
        </div>

        <div className="lg:col-span-5">
          <EditorSidebar
            sourceType={sourceType}
            shape={shape}
            setShape={setShape}
            borderWidth={borderWidth}
            setBorderWidth={setBorderWidth}
            borderColor={borderColor}
            setBorderColor={setBorderColor}
            textLayers={textLayers}
            selectedTextId={selectedTextId}
            onSelectText={setSelectedTextId}
            onAddTextLayer={handleAddTextLayer}
            onUpdateTextLayer={handleUpdateTextLayer}
            onDeleteTextLayer={handleDeleteTextLayer}
            fps={fps}
            setFps={setFps}
            quality={quality}
            setQuality={setQuality}
            autoFit500Kb={autoFit500Kb}
            setAutoFit500Kb={setAutoFit500Kb}
            audioSource={audioSource}
            audioSampleRate={audioSampleRate}
            setAudioSampleRate={setAudioSampleRate}
            audioChannels={audioChannels}
            setAudioChannels={setAudioChannels}
            audioBitDepth={audioBitDepth}
            setAudioBitDepth={setAudioBitDepth}
            clipDuration={clipDuration}
            isExporting={isExporting}
            exportProgress={exportProgress}
            exportStatus={exportStatus}
            exportError={exportError}
            exportResult={exportResult}
            isResultStale={isResultStale}
            onRenderExport={ensureRenderedExport}
            onDownloadWebp={handleDownloadWebp}
            onDownloadWav={handleDownloadWav}
            onOpenWhatsAppModal={handleOpenWhatsAppModal}
          />
        </div>
      </div>

      
      {/* Send to WhatsApp FormData Modal */}
      {waModalOpen && (
        <CustomSendWhatsAppModal
          isOpen={waModalOpen}
          webpBlob={exportResult?.webpBlob || null}
          wavBlob={exportResult?.wavBlob || null}
          stickerTitle={
            textLayers[0]?.text?.trim() ||
            sessionMeta?.fileName?.replace(/\.[^.]+$/, "") ||
            "Custom Sticker"
          }
          onClose={() => setWaModalOpen(false)}
        />
      )}
    </div>
  );
}
